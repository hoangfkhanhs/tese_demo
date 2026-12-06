# KhoPhim — HTML/CSS/JS + Google Sheets

## Tính năng
- Danh sách phim, tìm kiếm và lọc theo YouTube / Facebook / Khác.
- Thêm phim mới, sửa thông tin phim.
- Tự tạo Tập 1 từ URL đầu tiên.
- Thêm URL tập tiếp theo, mở URL trong tab mới, xóa tập.
- Dữ liệu lưu vào Google Sheets qua Google Apps Script.
- Giao diện sáng, responsive cho máy tính và điện thoại.

## 1. Tạo Google Sheets
1. Mở https://sheets.google.com và tạo bảng tính mới, đặt tên `KhoPhim`.
2. Không cần tự tạo cột; hàm `setup()` trong Apps Script sẽ tạo hai trang tính `PHIM` và `TAP_PHIM`.
3. Vào **Tiện ích mở rộng → Apps Script**.
4. Xóa nội dung mẫu trong `Code.gs`, dán toàn bộ nội dung file `Code.gs` trong thư mục này.
5. Nhấn **Lưu**. Chọn hàm `setup` trên thanh công cụ và nhấn **Run/Chạy** lần đầu; cấp quyền truy cập Google Sheets khi được hỏi.
6. Quay lại Google Sheets, kiểm tra đã có hai trang tính `PHIM` và `TAP_PHIM`.

## 2. Triển khai Apps Script thành API
1. Trong Apps Script, nhấn **Triển khai → Tạo bản triển khai mới**.
2. Chọn loại hình triển khai **Ứng dụng web (Web app)**.
3. Mô tả: `KhoPhim API`.
4. **Thực thi với tư cách (Execute as): Tôi (Me)**.
5. **Ai có quyền truy cập (Who has access): Bất kỳ ai (Anyone)**.
6. Nhấn **Triển khai**, cấp quyền nếu Google yêu cầu.
7. Sao chép URL ứng dụng web có dạng `https://script.google.com/macros/s/....../exec`.
   - Dùng URL kết thúc bằng `/exec`, không dùng `/dev`.
8. Khi sửa Code.gs sau này, vào **Triển khai → Quản lý bản triển khai → Chỉnh sửa → Phiên bản mới → Triển khai** để cập nhật API.

## 3. Kết nối website với Google Sheets
1. Mở file `app.js`.
2. Tìm dòng:
   `const API_URL = "DAN_URL_WEB_APP_CUA_BAN_VAO_DAY";`
3. Thay phần trong dấu ngoặc kép bằng URL `/exec` vừa sao chép.
4. Lưu file.

## 4. Đưa website lên GitHub Pages
1. Đăng nhập GitHub và tạo repository mới, ví dụ `kho-phim`.
2. Tải lên các file `index.html`, `styles.css`, `app.js` (không bắt buộc tải `Code.gs` và `README.md`).
3. Mở **Settings → Pages**.
4. Trong **Build and deployment**, chọn **Deploy from a branch**.
5. Chọn branch `main`, folder `/ (root)`, nhấn **Save**.
6. Đợi GitHub triển khai. Website có URL dạng:
   `https://TEN-GITHUB-CUA-BAN.github.io/kho-phim/`

## 5. Kiểm tra
1. Mở URL GitHub Pages.
2. Trạng thái góc trên phải cần hiện `Đã đồng bộ`.
3. Thêm một phim, nhập URL YouTube/Facebook và lưu.
4. Mở Google Sheets, kiểm tra dòng mới trong `PHIM` và `TAP_PHIM`.
5. Mở chi tiết phim, nhấn `＋ Thêm tập`, nhập URL tập tiếp theo.
6. Nhấn `Mở` ở một tập để mở đường dẫn trong tab mới.

## Lưu ý quan trọng về quyền truy cập
- Cấu hình `Anyone` giúp khách truy cập website có thể đọc và ghi dữ liệu mà không cần đăng nhập.
- Vì không có đăng nhập, **bất kỳ ai có URL website/API đều có thể thêm, sửa hoặc xóa dữ liệu**. Không lưu thông tin cá nhân, mật khẩu hay dữ liệu nhạy cảm trong bảng tính này.
- Không chia sẻ quyền chỉnh sửa trực tiếp Google Sheets nếu người dùng chỉ cần dùng website. Apps Script chạy bằng quyền của chủ sở hữu.
- Google có thể hiển thị trang cấp quyền/cảnh báo khi bạn triển khai lần đầu. Chỉ cấp quyền cho script do chính bạn tạo và kiểm tra mã nguồn.
- Website chỉ lưu URL và mở URL trong tab mới; không tải video về, không vượt qua giới hạn riêng tư/quyền truy cập của Facebook hoặc YouTube. Một số URL có thể yêu cầu người xem đăng nhập hoặc được cấp quyền.
- Không thể đảm bảo dịch vụ Google Apps Script luôn hoạt động không giới hạn; tài khoản Google có hạn mức sử dụng.

## Ghi chú kỹ thuật
- Đọc dữ liệu dùng JSONP để tránh vấn đề CORS khi website chạy trên GitHub Pages.
- Ghi dữ liệu dùng POST `application/x-www-form-urlencoded` với `mode: no-cors`; trình duyệt không cho đọc phản hồi POST. Giao diện sẽ đọc lại dữ liệu từ Sheets sau khi gửi để đồng bộ.
- Nếu lần đầu không hiện dữ liệu, kiểm tra URL `/exec`, quyền triển khai `Anyone`, và đã chạy `setup()` hay chưa.
