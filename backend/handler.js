const AWS = require('aws-sdk');
const crypto = require('crypto');

const rekognition = new AWS.Rekognition();
const dynamoDb = new AWS.DynamoDB.DocumentClient();
const s3 = new AWS.S3({ signatureVersion: 'v4' });

const TABLE_NAME = process.env.DYNAMODB_TABLE;
const BUCKET_NAME = process.env.UPLOAD_BUCKET;

// CORS headers
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': true,
};

// 1. Analyze a single frame (base64 image) sent from the browser
module.exports.analyzeFrame = async (event) => {
  try {
    const body = JSON.parse(event.body);
    if (!body.image) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Image is required' }) };
    }

    // Decode base64 image
    const base64Data = body.image.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    const params = {
      Image: {
        Bytes: buffer
      },
      MaxLabels: 10,
      MinConfidence: 75
    };

    const data = await rekognition.detectLabels(params).promise();
    
    // Save live frame result to DB (Optional, but good for tracking)
    const videoId = 'live-stream';
    const timestamp = Date.now();
    
    await dynamoDb.put({
      TableName: TABLE_NAME,
      Item: {
        videoId,
        timestamp,
        labels: data.Labels
      }
    }).promise();

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ labels: data.Labels })
    };
  } catch (error) {
    console.error('Error analyzing frame:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};

// 2. Generate Pre-signed URL for direct S3 upload
module.exports.generateUploadUrl = async (event) => {
  try {
    const fileName = `${crypto.randomBytes(16).toString('hex')}.mp4`;
    const params = {
      Bucket: BUCKET_NAME,
      Key: fileName,
      Expires: 300, // 5 minutes
      ContentType: 'video/mp4',
    };

    const uploadUrl = await s3.getSignedUrlPromise('putObject', params);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ uploadUrl, fileName })
    };
  } catch (error) {
    console.error('Error generating upload URL:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};

// 3. Process video when uploaded to S3 (S3 Event Trigger)
module.exports.processVideoS3 = async (event) => {
  try {
    const bucket = event.Records[0].s3.bucket.name;
    const key = decodeURIComponent(event.Records[0].s3.object.key.replace(/\+/g, ' '));

    console.log(`Starting label detection for video ${key} in bucket ${bucket}`);

    const params = {
      Video: {
        S3Object: {
          Bucket: bucket,
          Name: key
        }
      },
      MinConfidence: 75
    };

    const data = await rekognition.startLabelDetection(params).promise();
    const jobId = data.JobId;

    console.log(`Started job: ${jobId}`);

    // Store the job ID to track its status (or it can trigger an SNS topic later)
    await dynamoDb.put({
      TableName: TABLE_NAME,
      Item: {
        videoId: key,
        timestamp: Date.now(),
        jobId: jobId,
        status: 'IN_PROGRESS'
      }
    }).promise();

    return { statusCode: 200, body: JSON.stringify({ message: 'Video processing started' }) };
  } catch (error) {
    console.error('Error processing S3 video:', error);
    throw error;
  }
};

// 4. Get Analysis Results
module.exports.getAnalysisResults = async (event) => {
  try {
    // Scan all items (simplified for demo. Normally you'd query by videoId)
    const data = await dynamoDb.scan({
      TableName: TABLE_NAME,
      Limit: 50
    }).promise();

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ results: data.Items })
    };
  } catch (error) {
    console.error('Error fetching results:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};
