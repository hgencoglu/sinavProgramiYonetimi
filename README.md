# Sınav Programı Yönetimi

Fakültemizdeki 8 bölüm için web tabanlı sınav programı yönetimi uygulaması.

## Mimari

- `frontend`: React + TypeScript
- `backend`: Node.js + Express + TypeScript
- `database`: PostgreSQL şeması ve sorgular

## Kurulum

### Backend

1. `backend/env.example` dosyasını proje kökündeki `.env` dosyasına kopyalayın ve LDAP/DB bilgilerini girin.
2. Kurulum ve çalıştırma:

```
cd backend
npm install
npm run dev
```

### Frontend

1. `frontend/env.example` dosyasını proje kökündeki `.env` dosyasına kopyalayın.
2. Kurulum ve çalıştırma:

```
cd frontend
npm install
npm run dev
```

## Veritabanı

SQL şeması `database/schema.sql` ve örnek sorgular `database/queries.sql` içindedir.

## Özellikler

- LDAP destekli login
- LDAP kapalıysa lokal admin ile login (`AUTH_MODE=local`)
- Ders, derslik ve hoca giriş/düzenleme ekranları
- Sınav programı sürükle-bırak düzenleme ekranı
