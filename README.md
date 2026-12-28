# Vector Lab · PBL4

[**Mở báo cáo tương tác**](https://pbl4.luongduytoan.io.vn/?lang=vi) · [**English demo**](https://pbl4.luongduytoan.io.vn/?lang=en) · [English README](README.en.md)

Khi một máy lưu trữ ngừng hoạt động, hệ thống còn tìm được đúng điều luật không? Vector Lab cho phép bạn theo dõi một câu hỏi từ trình duyệt đến từng cụm dữ liệu, thử ngắt các node và đối chiếu với kết quả nhóm đã đo.

[![Bản đồ tương tác của Vector Lab](docs/overview.png)](https://pbl4.luongduytoan.io.vn/?lang=vi)

## Khám phá báo cáo

| Trang | Có thể thử |
|---|---|
| [Giới thiệu](https://pbl4.luongduytoan.io.vn/?lang=vi) | Chọn một thành phần trên sơ đồ, phát từng chặng, so sánh kết quả khi dừng các node. |
| [Toàn cảnh](https://pbl4.luongduytoan.io.vn/?lang=vi#/toan-canh/overview/1) | Theo câu hỏi của Mai qua 12 chặng trên bản đồ 2D hoặc 3D. |
| [Tình huống](https://pbl4.luongduytoan.io.vn/?lang=vi#/tinh-huong/offline/1) | Thử 8 tình huống về định tuyến, gián đoạn, phục hồi, cache và hàng đợi GPU. |
| [Mở rộng](https://pbl4.luongduytoan.io.vn/?scale=1&lang=vi) | Xem mô hình AWS theo tầng hoặc theo máy, sau đó mở [5 hướng phát triển](https://pbl4.luongduytoan.io.vn/?scale=1&view=roadmap&lang=vi). |

Bạn có thể thử các tình huống ngay trong trình duyệt. Nút **EN / VI** chuyển ngôn ngữ và ghi nhớ lựa chọn của bạn.

## Kiểm nghiệm V4

Ngày 27/12/2026, nhóm chạy ba tiến trình Storage trên **một máy**. Kho gồm 371.288 vector 1.024 chiều, chia thành 16 cụm và lưu hai bản mỗi vector. Với mỗi trạng thái, nhóm gửi tuần tự cùng 20 câu đến Coordinator. Mỗi lượt dò 8 cụm và lấy tối đa 9 đoạn.

| Trạng thái | Cụm còn đọc được | Lượt đọc đủ 8 cụm | Lượt có ID đích trong 9 kết quả |
|---|---:|---:|---:|
| Cả ba node hoạt động | 16/16 | 20/20 | 20/20 |
| Dừng N2 | 16/16 | 20/20 | 20/20 |
| Dừng N2 và N3 | 11/16 | 3/20 | 17/20 |
| Dừng cả ba | 0/16 | 0/20 | 0/20 |

Khi dừng cả ba node, cả 20 lượt trả HTTP 503. Số đo trên phản ánh khả năng truy xuất đoạn đích trong bài thử này. Mô hình AWS sáu node và các hướng phát triển là đề xuất.

## Nhóm thực hiện

**Xây dựng hạ tầng phân tán có khả năng chịu lỗi và phục hồi cho cơ sở dữ liệu vector**<br>
PBL4 · Dự án Hệ điều hành và Mạng máy tính<br>
Khoa Điện tử và Trí tuệ nhân tạo, Trường Đại học Bách khoa – Đại học Đà Nẵng<br>
Giảng viên hướng dẫn **TS. Phạm Minh Tuấn**

- Nguyễn Anh Hoàng — lưu trữ, chỉ mục HNSW và phục hồi
- Phan Tấn Sơn — điều phối, định tuyến và tìm kiếm phân tán
- Lương Duy Toàn — web, dữ liệu luật, embedding và hạ tầng

## Chạy trên máy

Dùng Node.js 24 và pnpm 10.17.1. Giao diện dùng React, TypeScript, Vite, Canvas và Three.js.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Chạy `pnpm check` để kiểm thử và tạo bản dựng. Dùng `pnpm preview` để xem thử trên máy.

## Nguồn hình ảnh

Logo trường lấy từ bìa báo cáo PBL4 của nhóm. Sơ đồ hạ tầng sử dụng [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/).
