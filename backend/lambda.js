const { RekognitionClient, DetectLabelsCommand, StartLabelDetectionCommand } = require("@aws-sdk/client-rekognition");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, ScanCommand } = require("@aws-sdk/lib-dynamodb");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const crypto = require('crypto');

const rekognition = new RekognitionClient();
const dbClient = new DynamoDBClient();
const dynamoDb = DynamoDBDocumentClient.from(dbClient);
const s3 = new S3Client();

// Veritabanı adı direkt yazıldı
const TABLE_NAME = "VideoAnalizSonuclari"; 

exports.handler = async (event) => {
    try {
        // Çevre değişkeninden S3 kova adını al
        const BUCKET_NAME = process.env.UPLOAD_BUCKET; 
        
        let path = event.rawPath || event.path;
        let method = (event.requestContext && event.requestContext.http && event.requestContext.http.method) || event.httpMethod;

        // CORS ayarları
        const headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Credentials': true,
        };

        // Eğer tetikleyici API değil de S3 ise (Video yüklendiyse)
        if (!path && event.Records && event.Records[0].eventSource === 'aws:s3') {
            const bucket = event.Records[0].s3.bucket.name;
            const key = decodeURIComponent(event.Records[0].s3.object.key.replace(/\+/g, ' '));
            
            const command = new StartLabelDetectionCommand({
                Video: { S3Object: { Bucket: bucket, Name: key } },
                MinConfidence: 75
            });
            const data = await rekognition.send(command);
            await dynamoDb.send(new PutCommand({
                TableName: TABLE_NAME,
                Item: { videoId: key, timestamp: Date.now(), jobId: data.JobId, status: 'IN_PROGRESS' }
            }));
            return;
        }

        // ROTA 1: API CORS İstekleri
        if (method === 'OPTIONS') {
            return { statusCode: 200, headers, body: '' };
        }

        // ROTA 2: Canlı Kamera Analizi
        if (method === 'POST' && path && path.includes('/analyze-frame')) {
            const body = JSON.parse(event.body);
            if (!body.image) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Image is required' }) };

            const base64Data = body.image.replace(/^data:image\/\w+;base64,/, '');
            const buffer = Buffer.from(base64Data, 'base64');

            const command = new DetectLabelsCommand({ Image: { Bytes: buffer }, MaxLabels: 10, MinConfidence: 75 });
            const data = await rekognition.send(command);
            
            await dynamoDb.send(new PutCommand({
                TableName: TABLE_NAME,
                Item: { videoId: 'live-stream', timestamp: Date.now(), labels: data.Labels }
            }));
            return { statusCode: 200, headers, body: JSON.stringify({ labels: data.Labels }) };
        }
        
        // ROTA 3: Video Yükleme Linki Alma
        if (method === 'GET' && path && path.includes('/upload-url')) {
            const fileName = `${crypto.randomBytes(16).toString('hex')}.mp4`;
            const command = new PutObjectCommand({ Bucket: BUCKET_NAME, Key: fileName, ContentType: 'video/mp4' });
            const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
            return { statusCode: 200, headers, body: JSON.stringify({ uploadUrl, fileName }) };
        }

        // ROTA 4: Geçmiş Sonuçları Çekme
        if (method === 'GET' && path && path.includes('/results')) {
            const command = new ScanCommand({ TableName: TABLE_NAME, Limit: 50 });
            const data = await dynamoDb.send(command);
            return { statusCode: 200, headers, body: JSON.stringify({ results: data.Items }) };
        }

        return { statusCode: 404, headers, body: JSON.stringify({ message: "Not found", path }) };
    } catch (error) {
        console.error(error);
        return { statusCode: 500, headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: error.message }) };
    }
};
