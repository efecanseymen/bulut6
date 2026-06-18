# Proje 6: Video Akışı ve İşleme - Kurulum ve Dağıtım Rehberi

Harika! Kodlar tamamen yazıldı ve hazır. Bu proje AWS Lambda, API Gateway, DynamoDB ve S3 kullanarak **tamamen sunucusuz (serverless)** bir yapıda çalışmaktadır.

Sistemi ayağa kaldırmak için aşağıdaki adımları sırasıyla uygulayın.

## Adım 1: AWS CLI ve Kimlik Bilgilerini Ayarlama
1. Bilgisayarınızda **AWS CLI** yüklü değilse yükleyin.
2. Terminali (PowerShell veya CMD) açın ve şu komutu girin:
   ```bash
   aws configure
   ```
3. AWS hesabınızdan aldığınız `Access Key ID` ve `Secret Access Key` bilgilerinizi girin. `Default region name` olarak `us-east-1` girin.

## Adım 2: Serverless Framework Kurulumu
Bilgisayarınızda Node.js yüklü olması gerekir. Ardından terminalde şu komutu çalıştırarak Serverless Framework'ü global olarak kurun:
```bash
npm install -g serverless
```

## Adım 3: Projeyi AWS'ye Yükleme (Deploy)
1. Terminalde projenin `backend` klasörüne gidin:
   ```bash
   cd C:\Users\efeca\Desktop\bp6\backend
   ```
2. Gerekli kütüphaneleri (şimdilik boş olsa da adettendir) kurun:
   ```bash
   npm install
   ```
3. Sihirli komutu çalıştırın:
   ```bash
   serverless deploy
   ```
4. Bu işlem 1-2 dakika sürebilir. İşlem bittiğinde ekranda şöyle bir çıktı göreceksiniz:
   ```
   endpoints:
     POST - https://xxxxxxx.execute-api.us-east-1.amazonaws.com/analyze-frame
     GET - https://xxxxxxx.execute-api.us-east-1.amazonaws.com/upload-url
     ...
   ```
5. Buradaki ana adresi kopyalayın (Örn: `https://xxxxxxx.execute-api.us-east-1.amazonaws.com`).

## Adım 4: Frontend Uygulamasını Çalıştırma
1. `frontend` klasöründeki `index.html` dosyasını tarayıcınızda açın. (Daha iyi bir deneyim için VS Code Live Server eklentisiyle de açabilirsiniz).
2. Arayüzde bulunan **"API Gateway URL"** kutusuna, Adım 3'te kopyaladığınız adresi yapıştırın.
3. Artık hazırsınız!

### Özellikler:
- **Canlı Analiz:** Kamerayı Başlat butonuna basarak tarayıcınızdan alınan görüntülerin her 2 saniyede bir AWS Rekognition'a gidip canlı olarak nesne tespiti yapmasını izleyebilirsiniz.
- **Video Yükleme:** S3'e doğrudan video yükleyip arka planda Rekognition Video analizi başlatabilirsiniz.
- **Analiz Geçmişi:** Yapılan işlemler DynamoDB'ye kaydedilir. Bu sekmeden sonuçları görebilirsiniz.
