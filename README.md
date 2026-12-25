# Đào Vàng · TMT Year End Party

- `host.html`: mở trên máy tính nối với màn chiếu.
- `index.html`: điện thoại của khách (vào bằng mã QR).

## 1. Tạo Firebase (đồng bộ điện thoại với màn chiếu)
1. Vào https://console.firebase.google.com, đăng nhập Gmail, tạo project mới (tắt Analytics cũng được).
2. Vào Realtime Database → Create Database → chọn Singapore → Locked mode.
3. Mở tab Rules, thay toàn bộ bằng đoạn dưới rồi bấm Publish:

```json
{ "rules": { "rooms": { "$code": { ".read": true, ".write": true } } } }
```

4. Project settings (bánh răng) → Your apps → bấm `</>` → đặt tên → Register.
   Sao chép các dòng bên trong `firebaseConfig = { ... }` và dán vào trong
   `window.FIREBASE_CONFIG = { ... }` của file `js/config.js`. Phải có dòng `databaseURL`.

Trên 100 người: gói miễn phí chỉ cho 100 kết nối cùng lúc, cần nâng lên gói Blaze trước tiệc.

## 2. Đưa lên link bằng GitHub Pages (giống bản mẫu)
1. Giải nén file zip. Sửa `js/config.js` như bước 1 (mở bằng Notepad).
2. Đăng ký/đăng nhập https://github.com. Bấm dấu + → New repository.
3. Tên: `dao-vang-tmt`, chọn **Public**, bấm Create repository.
4. Bấm "uploading an existing file". Kéo **các thứ bên trong** thư mục `tmt-dao-vang`
   (index.html, host.html, README.md, thư mục js và css) vào, rồi Commit changes.
5. Settings → Pages → Source: Deploy from a branch → Branch: main, /(root) → Save.
6. Đợi vài phút. Link của bạn:
   - Màn chiếu: `https://TÊN-TÀI-KHOẢN.github.io/dao-vang-tmt/host.html`
   - Người chơi: quét QR trên màn chiếu.

Nếu GitHub gửi cảnh báo về "Google API key": khóa web của Firebase vốn hiển thị công khai,
quyền truy cập do phần Rules quyết định.

## 3. Thử trước tiệc (ít nhất 1–2 ngày)
- Mở link host.html, kiểm tra không còn dòng "Chế độ chạy thử".
- Tạo phòng, nhờ 5–10 người quét QR, chơi hết một ván bằng cả wifi và 4G.
- Bấm **Soạn câu hỏi** và dán câu hỏi thật trên đúng máy, đúng trình duyệt sẽ dùng ở tiệc.
  Đừng ghi vào `js/questions.js` vì khách đọc được.

## 4. Tổ chức ở tiệc
1. Nối laptop với màn chiếu/LED, mở host.html bằng Chrome, bấm F11 để toàn màn hình.
2. Cắm sạc, tắt chế độ ngủ, bật loa. Giữ tab game luôn ở phía trước.
3. Bấm **Tạo phòng mới**. MC mời khách quét QR, nhập tên, chọn avatar.
4. Đủ người thì bấm **Bắt đầu**. Đào và đặt cược tự chuyển. MC bấm
   **Công bố đáp án** → **Xem bảng xếp hạng** → **Câu tiếp theo**.
5. Sau câu 10 bấm **Trao giải**, rồi **Tải kết quả CSV** trước khi chơi ván mới.

Sự cố: khách thoát ra thì quét lại QR trên đúng điện thoại, trình duyệt đó.
Máy host lỡ tải lại trang thì bấm **Tiếp tục phòng**.
Sau tiệc, đổi `.read` và `.write` trong Rules thành `false`.

## Âm thanh
Nút 🔊 góc dưới phải. Nhạc nền chỉ phát ở màn chiếu; có thể chọn MP3 của bạn (chọn lại nếu tải lại trang).

## Luật chơi
- Logo TMT: +800, mỗi lượt đào bắt đầu với 2 logo.
- Mỏ chung: ai gắp trước được món đó, người sau bị "Hụt!". Trên 30 người thì ẩn dây móc của người khác.
- 10 câu: đào vàng 20 giây → chủ đề → đặt cược (mọi câu) → trả lời 15 giây.
- Không cược: đúng +200, cộng tối đa 100 điểm tốc độ.
- Có cược: đúng thì được thêm số đã cược (cộng điểm tốc độ), sai thì mất.
- Câu cuối "Đêm vàng": cược trên cả két, thắng x2.

Thời gian và điểm số chỉnh trong `js/config.js`.
