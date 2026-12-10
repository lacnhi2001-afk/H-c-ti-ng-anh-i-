# Học tiếng Anh

App cá nhân: lịch học theo tuần có ô tick, sổ lỗi sai, cụm từ ôn theo lịch, điểm test và tiến độ.
Chạy được khi không có mạng, cài được lên màn hình chính của điện thoại và lên máy tính.
Dữ liệu nằm trong trình duyệt của từng máy. Tải file sao lưu ở tab Cài đặt trước khi đổi máy.

## Đưa lên GitHub Pages

Cách 1, repo riêng:
1. Tạo repo mới (ví dụ `hoc-tieng-anh`), tải toàn bộ file trong thư mục này lên nhánh `main`.
2. Vào Settings > Pages, chọn Deploy from a branch, nhánh `main`, thư mục `/ (root)`.
3. Mở `https://<tên-github>.github.io/hoc-tieng-anh/`.

Cách 2, để cạnh Sổ đời mình:
1. Tạo thư mục `hoc-tieng-anh` trong repo `My-life-note`, bỏ toàn bộ file vào đó.
2. Mở `https://<tên-github>.github.io/My-life-note/hoc-tieng-anh/`.

## Cài lên máy

- iPhone: mở bằng Safari, bấm Chia sẻ, chọn Thêm vào MH chính.
- Android và Chrome trên máy tính: tab Cài đặt có nút Cài app, hoặc dùng biểu tượng cài đặt trên thanh địa chỉ.

## Sửa nội dung

- `plan.js`: bài tập và lịch từng ngày (tên buổi, giờ, mô tả).
- `style.css`: màu và chữ.
- `app.js`: các tab và chức năng.
- Sau khi sửa file, đổi số phiên bản `VERSION` ở đầu `sw.js` để máy lấy bản mới.
