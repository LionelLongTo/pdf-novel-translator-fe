import React from 'react';

/** Trang phải của màn hình thêm sách. */
export function AddBookGuide() {
  return (
    <div className="add-guide">
      <h1 className="book-name is-medium">Thêm sách mới</h1>
      <div className="book-ornament" aria-hidden="true"><i /></div>
      <p>
        Đưa vào một cuốn tiểu thuyết tiếng Anh, Pháp, Tây Ban Nha, Đức, Ý, Nga, Hà Lan, Nhật hoặc Trung.
        NovelTrans dịch sang tiếng Việt, giữ nguyên chương mục và cách xưng hô của từng nhân vật.
      </p>
      <p>
        Dịch được tới đâu bạn đọc được tới đó. Dịch xong, sách lên kệ và tải về được bản PDF hoặc EPUB.
      </p>
    </div>
  );
}
