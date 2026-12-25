# Trade Simulator

Sanal bakiyeyle kaldıraçlı kripto işlem simülatörünün arayüzü. Fiyatlar ve mumlar Binance'in herkese açık verisinden gelir; hesap, emir ve pozisyonlar kendi backend'inde tutulur. Gerçek para ya da borsa hesabı kullanılmaz.

- Market ve limit emir, kaldıraç, TP/SL, tahmini likidasyon
- Anlık kâr/zarar, açık emirler, kapanmış pozisyonlar ve kazanç oranı
- Mum grafiği üzerinde trend, yatay çizgi, Fibonacci ve ölçüm araçları; çizimler hesaba kaydedilir
- Favoriler, açık/koyu tema, telefon düzeni

**Teknolojiler:** React 19, TypeScript, Vite, Tailwind CSS 4, lightweight-charts

## Kurulum

Node.js 22.12 veya üstü gerekir.

```bash
npm install
npm run dev:mock     # backend ve internet olmadan, sahte veriyle
```

Gerçek backend ile çalışmak için:

```bash
cp .env.example .env    # VITE_API_URL
npm run dev             # http://localhost:3000
```

`.env` oluşturmazsanız arayüz yayındaki sunucuya (`https://trade.tarikatasoy.com/api`) bağlanır.

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run dev:mock` | Sahte veri modu, istediğiniz kullanıcı adıyla girilir |
| `npm run build` | Tip kontrolü ve üretim derlemesi (`dist/`) |
| `npm run lint` | ESLint |
| `npm test` | Testler; ağa çıkmaz |

## Docker

```bash
docker build --build-arg VITE_API_URL=https://trade.example.com/api -t trade-simulator .
docker run -p 8080:80 trade-simulator
```

`VITE_` ile başlayan değerler derlemede koda gömülür ve herkes tarafından görülebilir; buraya anahtar yazmayın.

## Beklenen backend uçları

Bu repo yalnızca arayüzdür. Kullandığı uçlar (`Authorization: Bearer <token>`):

| Metot | Yol | Gövde |
| --- | --- | --- |
| POST | `/auth/login`, `/auth/register` | `{ username, password }` → `{ token }` |
| GET | `/wallet` | → `{ wallet: { balance } }` |
| POST | `/wallet/deposit` | `{ amount }` |
| GET | `/positions`, `/positions/history` | → `{ positions }` |
| PATCH | `/positions/:id` | `{ stop_loss, take_profit }`, silmek için `null` |
| POST | `/positions/:id/close` | `{ close_price }` |
| GET | `/orders` | → `{ orders }` |
| POST | `/orders` | `{ symbol, side, type, size, leverage, price, current_price, stop_loss, take_profit }` |
| POST | `/orders/:id/fill` | `{ fill_price }` |
| DELETE | `/orders/:id` | |
| GET, POST | `/favorites` | `{ symbol }` |
| DELETE | `/favorites/:symbol` | |
| GET | `/drawings/:symbol` | → `{ drawings }` |
| POST | `/drawings` | `{ symbol, drawings }` |

Bilinmesi gerekenler:

- Limit emirleri tarayıcı takip eder: emir, yalnızca uygulama bir sekmede açıkken gerçekleşir.
- Arayüz TP/SL ve likidasyon seviyelerini gösterir ama kendisi pozisyon kapatmaz; bunu backend yapmalıdır.

## Klasörler

```
src/
  components/   ekran parçaları
  hooks/        hesap, piyasa fiyatı, grafik ve çizim durumu
  lib/          kâr/zarar, doğrulama, çizim geometrisi, biçimlendirme (saf fonksiyonlar)
  services/     backend ve Binance bağlantıları
  mocks/        sahte backend (dev:mock ve testler)
```
