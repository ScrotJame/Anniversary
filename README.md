# Anniversary 💌

Một website nhỏ làm quà kỷ niệm 1 năm yêu nhau: một câu chuyện tương tác, mở từng món quà một, có nhạc nền phát suốt từ đầu đến cuối.

## Website làm gì

1. **Phong thư trước cửa tiệm**: nền là một tiệm quà mùa đông. Chạm vào phong thư để mở. Thư bay lên, tim bung ra, hiện tấm thiệp kỷ niệm, rồi nhạc bắt đầu phát.
2. **Hành trình**: vẫn trước cửa tiệm, các mốc kỷ niệm treo trên một sợi dây lượn sóng như ảnh kẹp trên dây phơi. Mỗi thẻ có một icon chibi, ngày và tiêu đề, vuốt ngang để xem hết. Chạm vào thẻ để đọc lá thư nhỏ của mốc đó: người có mật mã đọc thư thật, khách đọc thư trong `guest-letters.txt` (thẻ nào khách không có thư thì chỉ xem). Bấm **Vào gian hàng** để vào trong tiệm.
3. **Bên trong tiệm**: ba món quà đặt trên kệ (thư tay, gấu bông, bó hoa). Mỗi món mở ra một màn riêng:
   - **Thư tay**: lá thư kèm một dải ảnh kỷ niệm.
   - **Gấu bông**: ảnh polaroid kèm lời nhắn, sau đó là một bức tường ảnh rải rác.
   - **Bó hoa**: một lá thư cùng hoa và cánh hoa rơi.

   Mở món nào trước cũng được. Xem xong một món, bấm **Tiếp** sẽ sang thẳng món chưa xem kế tiếp theo vòng gấu → hoa → thư → gấu. Khi đã xem hết thì quay về tiệm.
4. **Món quà cuối** (mở sau khi đã xem đủ ba món): một trái tim 3D đang xoay. Phải chạm liên tục 10 lần, nếu ngừng quá 2 giây thì phải chạm lại từ đầu. Khi đủ, trái tim vỡ tung thành hàng chục trái tim nhỏ. Sau đó là mưa tim nhiều màu, ảnh polaroid vừa rơi vừa lật 3D, rồi hiện lời chúc và số ngày bên nhau.

Trình phát nhạc ở góc màn hình có playlist, chuyển bài và chỉnh âm lượng (âm lượng được nhớ cho lần sau).

Toàn bộ nội dung (ảnh, nhạc, thư, tên, ngày bắt đầu) lấy từ các thư mục trong `public/content/`, nên muốn đổi nội dung thì không cần sửa code. Ảnh thật và nhạc nằm trong một repo private riêng, repo này để công khai mà không lộ dữ liệu cá nhân.

**Công nghệ:** Next.js 16 (App Router, static export), React 19, Tailwind CSS 4, Motion, three.js.

---

## Cài đặt

### Yêu cầu

- [Node.js](https://nodejs.org/) **24+**
- Git

### 1. Clone repo

```bash
git clone https://github.com/ScrotJame/Anniversary.git
cd Anniversary
```

### 2. (Không bắt buộc) Lấy ảnh thật và nhạc từ repo private

Cần quyền truy cập repo `ScrotJame/Anniversary-content`. Clone repo đó vào thư mục `content-private/` nằm trong repo này:

```bash
git clone https://github.com/ScrotJame/Anniversary-content.git content-private
```

Bỏ qua bước này thì web vẫn chạy được, chỉ là dùng ảnh mẫu và không có nhạc.

### 3. Cài thư viện và chạy

```bash
npm install
npm run dev      # http://localhost:3000
```

Các lệnh khác:

```bash
npm run build        # xuất file tĩnh ra thư mục out/ (đường dẫn gốc /Anniversary)
npm test             # chạy unit test
npm run lint         # kiểm tra code
npm run sync-photos  # chép ảnh và nhạc từ content-private/ sang public/content/
```

`npm run dev` và `npm run build` tự chạy `sync-photos` trước, nên thường không phải gọi lệnh này bằng tay.

---

## Tùy chỉnh nội dung: `public/content/`

Thêm hoặc xoá file trong các thư mục dưới đây, không cần sửa code. Thứ tự sắp theo tên file (`01-`, `02-`, …).

| Thư mục / file | Định dạng | Dùng ở |
|---|---|---|
| `music/` | `.mp3 .m4a .ogg .wav` | Playlist phát xuyên suốt |
| `polaroid/` | `.jpg .jpeg .png .webp .gif .avif .svg` | Màn Gấu bông: ảnh polaroid |
| `collage/` | như trên | Màn Gấu bông (tiếp): ảnh rải rác |
| `memories/` | như trên | Màn Thư tay: dải ảnh |
| `finale/` | như trên | Màn cuối: ảnh rơi cùng mưa tim |
| `letters/polaroid.txt`, `memories.txt`, `flowers.txt` | văn bản | Nội dung thư; cách nhau 1 dòng trống là sang đoạn mới |
| `timeline.json` | JSON | Màn Hành trình: `[{ "date": "2025-12-02", "title": "Ngày đầu tiên" }, …]` theo thứ tự hiển thị. `date` ghi `YYYY-MM-DD` thì hiện `02/12/2025`, ghi chữ khác (như `Tết 2026`) thì giữ nguyên. Không có file này thì bỏ qua màn |
| `letters/timeline/01.txt`, `02.txt`, … | văn bản | Thư của từng mốc: số trong tên = thứ tự mốc trong `timeline.json`. Thiếu file thì mốc đó không có thư |
| `guest-letters.txt` | văn bản | Thư cho **khách** (nhập sai mật mã), gom hết trong một file, chia phần bằng các dòng `[polaroid]`, `[memories]`, `[flowers]`, `[timeline 2]`… Hướng dẫn nằm ngay đầu file. File này **không mã hoá**, ai cũng đọc được |
| `settings.json` | JSON | Tên hai người, ngày bắt đầu (`YYYY-MM-DD`), các tiêu đề, chữ trên thiệp (`cardText`, và `guestCardText` cho khách), ngày mở thư (`unlockAt`) |

- **Tên bài hát** lấy từ tên file: `01 - Perfect - Ed Sheeran.mp3` hiện là *Perfect · Ed Sheeran*. Nên dùng mp3 128–192 kbps, nhẹ hơn wav khoảng 10 lần.
- **Ảnh** nên thu nhỏ còn khoảng 1600px ở cạnh dài trước khi bỏ vào, vì static export không tự nén ảnh.
- **Ảnh mẫu** (`*-mau.svg`) chỉ để demo. Thư mục nào có ảnh thật thì ảnh mẫu tự ẩn.
- **Icon chibi của màn Hành trình** nằm ngoài `public/content/`, ở `public/chibi-icon/`: dùng `.svg`, `.png` hoặc `.jpg`, đặt tên gì cũng được. Mỗi lần vào trang, các icon và một hình trái tim được xáo ngẫu nhiên lên các thẻ. Mỗi hình được dùng một lượt rồi mới lặp lại, và hai thẻ cạnh nhau không bao giờ trùng hình (nên cũng không có hai trái tim liền nhau). Không có icon nào thì thẻ nào cũng hiện trái tim. Ảnh `.jpg` nền trắng được hoà vào màu giấy của thẻ nên không bị ô trắng; nên thu nhỏ icon còn khoảng 400–600px cho nhẹ. Thiếu icon thì thẻ hiện trái tim. Icon được commit vào repo công khai này.
- **Ảnh nền từng màn:** đặt file tên `background.*` (jpg, png, webp, svg) vào thư mục của màn đó, ví dụ `polaroid/`, `collage/`, `memories/`, `finale/`, hoặc tạo thêm `flowers/`. Ảnh nền không bị tính là ảnh của màn.
  - Màn phong thư mặc định dùng `public/shop_bg.svg` (có thể thay bằng `envelope/background.*`).
  - Màn Hành trình cũng mặc định dùng `public/shop_bg.svg` (có thể thay bằng `timeline/background.*`).
  - Màn quà luôn dùng `public/inside_shop_bg.svg`, vì vị trí các món quà được căn theo kệ trong ảnh này (xem `GIFTS` trong `src/components/screens/GiftsScreen.tsx`).

### Khoá thư đến một ngày: `unlockAt`

Trong `settings.json`, đặt `"unlockAt": "2026-12-02T00:00:00+07:00"` (ngày giờ kèm múi giờ). Trước thời điểm đó web vẫn vào được và nghe nhạc được, nhưng chạm phong thư chỉ hiện đếm ngược. Đến giờ, chạm lại là thư tự mở, không cần deploy lại.

Đây là khoá thật, không phải chỉ ẩn nút: lúc build, `scripts/seal-content.mts` mã hoá ảnh và thư bằng hai khoá AES ngẫu nhiên (một cho ảnh, một cho thư), rồi cả hai khoá được mã hoá theo thời gian bằng [drand tlock](https://github.com/drand/tlock-js). Mạng drand chỉ công bố chìa giải mã đúng giờ đã hẹn, nên chỉnh giờ máy hay xem mã nguồn đều không đọc được. Sau khi build, `scripts/strip-sealed.mjs` xoá bản rõ khỏi `out/` và làm build thất bại nếu còn sót chữ trong thư hay ảnh.

### Mật khẩu: `UNLOCK_PASS`

Mật khẩu là **mật mã 4 chữ số** (ví dụ `2112`); đặt khác đi thì build báo lỗi. Sau ngày mở thư, chạm phong thư sẽ hiện ổ khóa 4 ô số ngay trên phong thư. Nhập đủ 4 số là thử ngay:

- Đúng: mở thư như bình thường. Máy đó **nhớ mật mã**, lần sau chạm phong thư là tự mở, không hỏi lại (nếu đổi `UNLOCK_PASS` thì mã đã nhớ hết hiệu lực và trang hỏi lại).
- Sai: phong thư lắc nhẹ rồi mở luôn ở chế độ khách, không cho nhập lại. Khách vẫn đi hết các màn (quà, polaroid, kỷ niệm, kết) và thấy **ảnh thật** như người có mật mã, nhưng đọc thư trong `public/content/guest-letters.txt` thay cho thư thật. Nếu file đó không có phần `[flowers]` thì khách chạm bó hoa sẽ được tính là đã mở và chuyển luôn sang món kế tiếp. Ảnh mẫu (`*-mau.*`) chỉ hiện cho khách khi ảnh thật chưa giải mã xong hoặc giải mã lỗi. Quay về phong thư (hoặc tải lại trang) thì được nhập lại, **tối đa 3 lần trên mỗi máy**. Sai đủ 3 lần thì máy đó chỉ còn vào được chế độ khách, không hiện ổ khóa nữa.
- Việc ghi nhớ nằm trong `localStorage` của từng trình duyệt (`src/lib/remember.ts`), vì GitHub Pages không có server để nhớ IP hay số lần thử. Mở tab ẩn danh, đổi trình duyệt hoặc xoá dữ liệu trang là được thử lại từ đầu; muốn mở khoá lại cho một máy đã bị khoá thì xoá dữ liệu trang đó trong cài đặt trình duyệt.

- Mật khẩu **không bao giờ để trong repo**. Trên GitHub: Settings → Secrets and variables → Actions → New repository secret, tên `UNLOCK_PASS`. Trên máy: tạo file `.env.local` có dòng `UNLOCK_PASS=...` (file này đã bị `.gitignore` chặn).
- Mật khẩu là lớp khoá thứ hai, **chỉ cho thư**: khoá của thư được mã hoá bằng khoá suy ra từ mật khẩu, rồi mới khoá theo ngày. Nó vẫn có tác dụng sau `unlockAt`.
- Ảnh chỉ bị khoá theo ngày, không cần mật khẩu. Nghĩa là **sau `unlockAt`, ai có đường link cũng xem được ảnh thật** (ở chế độ khách). Trước `unlockAt` thì không ai xem được.
- Chưa đặt `UNLOCK_PASS` thì CI vẫn deploy (chỉ khoá theo ngày) và hiện cảnh báo.
- Không có server giới hạn số lần thử. Mật mã 4 số chỉ có 10.000 khả năng, nên người rành máy tính có thể dò ra trong vòng vài giờ. Nó đủ để giữ thư khỏi khách xem, chứ không phải khoá chắc chắn.

Lưu ý chung:

- Build cần mạng (để lấy thông tin của drand).
- Build lại sau thời điểm `unlockAt` thì chỉ còn khoá mật khẩu (nếu có). Không có mật khẩu thì ra bản bình thường, không khoá.
- Khoá chỉ che những gì được deploy. Nội dung đã commit vào repo công khai này thì ai cũng đọc được trên GitHub.

### Ảnh thật và nhạc: luôn để trong `content-private/`

Repo này công khai, nên ảnh (`.jpg .png …`) và nhạc (`.mp3 .wav …`) trong `public/content/` đã bị chặn trong `.gitignore`, không bao giờ bị commit. Muốn thêm hoặc đổi ảnh, nhạc thì:

1. Bỏ file vào `content-private/<thư mục>/` theo cùng cấu trúc với `public/content/`:
   ```
   content-private/
     polaroid/  memories/  collage/  finale/  music/
   ```
2. Chạy `npm run dev` (hoặc `npm run sync-photos`) để chép sang `public/content/`.
3. Lưu lên repo private bằng cách commit và push **trong thư mục `content-private/`**:
   ```bash
   cd content-private
   git add -A && git commit -m "Thêm ảnh" && git push
   ```

Không bỏ file thẳng vào `public/content/`: lần đồng bộ sau sẽ chép đè lên bằng nội dung trong `content-private/`.
