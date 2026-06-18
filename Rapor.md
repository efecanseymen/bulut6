# Bulut Bilişim Dersi Final Projesi - Proje 6: Video Akışı ve İşleme Uygulaması


## 1. Projenin Amacı ve Kapsamı
Bu projenin amacı, modern bulut teknolojileri kullanılarak ölçeklenebilir, sunucusuz (serverless) bir video akışı ve işleme platformu geliştirmektir. Proje kapsamında, geleneksel sunucular (EC2) yerine tamamen AWS'nin yönetilen sunucusuz servisleri tercih edilmiş, bu sayede maliyet optimizasyonu ve yüksek erişilebilirlik hedeflenmiştir. 

Sistem iki temel amaca hizmet etmektedir:
1. **Canlı Akış (Gerçek Zamanlı Analiz):** WebRTC kullanılarak doğrudan tarayıcı kamerasından alınan anlık görüntülerin AWS'ye aktarılması ve nesne tespitinin yapılması.
2. **Video Üzerinden Analiz (VOD):** Yüklenen `.mp4` formatındaki videoların asenkron olarak analiz edilerek içeriklerinden bilgi çıkarılması ve veri tabanına kaydedilmesi.

## 2. Kullanılan Teknolojiler

Proje gereksinimlerine ve hata payını en aza indirme stratejisine uygun olarak aşağıdaki teknoloji yığını seçilmiştir:

- **Frontend (Önyüz):** Vanilla HTML5, CSS3, JavaScript (Düşük gecikme ve sıfır bağımlılık).
- **Backend Dili:** Node.js (AWS Lambda ortamında hızlı çalışma ve asenkron yetenekleri nedeniyle).
- **Video İşleme API'si:** AWS Rekognition (Video ve Image API).
- **Depolama (Storage):** Amazon S3 (Video dosyalarının barındırılması).
- **Veritabanı (Database):** Amazon DynamoDB (Analiz sonuçlarının ve logların milisaniyelik gecikmelerle saklanması).
- **API Yönetimi:** AWS API Gateway.
- **Altyapı Kodlaması (IaC):** Serverless Framework (Tüm kaynakların otomatik oluşturulması ve yönetimi).

## 3. Mimari Tasarım ve AWS İş Akışı

Uygulamanın mimarisi, yüksek yük altında bile çökmeyecek tamamen olaya dayalı (event-driven) bir yapı üzerine kurulmuştur.

### 3.1. Gerçek Zamanlı Kamera Analiz Mimarisi (Live Stream)
- Kullanıcı tarayıcı üzerinden kameraya erişim izni verir.
- JavaScript, saniyede bir kameradan anlık kare (frame) alır ve Base64 formatına çevirir.
- Görüntü, **AWS API Gateway** üzerinden **AWS Lambda** (`analyzeFrame` fonksiyonu) servisine POST edilir.
- Lambda, aldığı resmi **AWS Rekognition DetectLabels API**'sine yollar, resmi analiz eder.
- Çıkan sonuçlar (etiketler ve doğruluk payları) kullanıcıya anında JSON formatında dönülür ve ekranda (frontend) listelenir.

### 3.2. Asenkron Video Dosyası Analiz Mimarisi (VOD)
- Kullanıcı frontend üzerinden S3 için geçici ve güvenli bir yükleme adresi (Pre-signed URL) talep eder.
- Video dosyası aracı sunucu kullanılmadan **doğrudan Amazon S3 Bucket'ına** yüklenir.
- S3'e dosya eklendiğinde oluşturulan *Event Notification*, **AWS Lambda** (`processVideoS3` fonksiyonu) servisini otomatik tetikler.
- Lambda, videoyu **AWS Rekognition StartLabelDetection API**'sine gönderir.
- İşlemin başladığı bilgisi ve `JobId` değeri **DynamoDB**'ye kaydedilir.

### 3.3. Veri Görselleştirme (Analiz Geçmişi)
- Kullanıcı "Geçmiş Sonuçlar" sekmesine tıkladığında, frontend API Gateway aracılığıyla `getAnalysisResults` Lambda fonksiyonunu çağırır.
- Bu fonksiyon **DynamoDB**'yi tarar (Scan/Query) ve daha önceden işlenmiş olan video kayıtlarını veya canlı analiz loglarını çekip tablo halinde kullanıcıya sunar.

## 4. Sonuç ve Elde Edilen Çıktılar

Bu proje sonucunda;
1. **Sıfır Sunucu Maliyeti:** Yalnızca istek geldiğinde çalışan Lambda fonksiyonları ve kullanıldıkça ödenen DynamoDB/S3 hizmetleri sayesinde sistem boştayken "sıfır" maliyet üretmektedir.
2. **Otomatik Ölçeklendirme:** Aynı anda 10.000 kullanıcı video yüklese dahi, Lambda fonksiyonları bağımsız olarak paralel çalışacak ve sistem herhangi bir darboğaza (bottleneck) girmeyecektir.
3. **Başarılı AI Entegrasyonu:** AWS Rekognition ile görüntüden nesne, etiket ve doğruluk oranı çıkarımı yüksek bir hızla gerçekleştirilmiştir.

Proje, bulut bilişimin sağladığı "hizmet olarak altyapı/yazılım" kavramlarını uçtan uca, gerçek dünya senaryolarında başarılı bir şekilde uygulamıştır.

---

## 📌 Proje Bağlantıları

- **GitHub Repository (Kaynak Kodlar):** [https://github.com/efecanseymen/bulut6](https://github.com/efecanseymen/bulut6.git)
- **Proje Tanıtım Videosu:** [Google Drive Video Linki](https://drive.google.com/drive/folders/1ENwTEGqvfneTgDHvjvS4VEGQdVE2hn6S?usp=drive_link)
