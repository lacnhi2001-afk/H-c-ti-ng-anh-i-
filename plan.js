/* Nội dung kế hoạch học. Muốn đổi bài tập hay lịch từng ngày thì sửa file này. */
(function () {
  "use strict";

  var BOOKS = [6, 7, 9]; /* Cambridge IELTS 6, 7, 9 */

  /* Mỗi kỹ năng có tên, nhãn ngắn và tên biến màu trong style.css */
  var SK = {
    listen: { name: "Listening", tag: "Nghe", c: "--listen" },
    speak: { name: "Speaking", tag: "Nói", c: "--speak" },
    read: { name: "Reading", tag: "Đọc", c: "--read" },
    write: { name: "Writing", tag: "Viết", c: "--write" },
    german: { name: "Tiếng Đức", tag: "Đức", c: "--german" },
    rest: { name: "Nghỉ", tag: "Nghỉ", c: "--rest" }
  };

  function slot(i) { return "Cambridge " + BOOKS[Math.floor(i / 4) % 3] + " · Test " + (i % 4 + 1); }

  /* Mỗi buổi tiếng Anh bọc quanh phần kỹ năng: xem sổ lỗi, ngữ pháp ở đầu, ghi cụm mới ở cuối */
  function wrapBlocks(mid) {
    var head = [
      { id: "err", s: "10:25", e: "10:30", t: "Xem sổ lỗi sai", d: "Mở tab Lỗi sai, đọc lại 5-10 lỗi gần nhất và đọc to câu đúng." },
      { id: "gram", s: "10:30", e: "10:45", t: "Destination C1", d: "1 unit: đọc giải thích, làm bài, rồi tự đặt 3 câu về cuộc sống của mình với cấu trúc vừa học." }
    ];
    var tail = [
      { id: "anki", s: "11:25", e: "11:30", t: "Ghi cụm mới", d: "5-8 collocation hoặc cụm cả câu vào tab Cụm từ. Không học từ lẻ." }
    ];
    return head.concat(mid, tail);
  }

  /* wd: 0 = thứ 2 ... 6 = chủ nhật. week: tuần thứ mấy kể từ ngày bắt đầu (1, 2, 3...) */
  function plan(wd, week) {
    if (wd === 1 || wd === 3) {
      return { sk: "german", sub: "Buổi tiếng Đức theo lịch của bạn.", blocks: [
        { id: "de", s: "10:25", e: "11:30", t: "Học tiếng Đức", d: "Basic lesson." },
        { id: "opt", opt: true, t: "Ôn cụm tiếng Anh, 10 phút", d: "Tùy chọn. Ôn thẻ ở tab Cụm từ nếu còn sức, bỏ qua nếu mệt." }
      ] };
    }
    if (wd === 6) {
      return { sk: "rest", sub: "Nghỉ. Một vòng ôn cụm 10 phút là đủ nếu bạn muốn giữ nhịp.", blocks: [
        { id: "opt", opt: true, t: "Ôn cụm tiếng Anh, 10 phút", d: "Tùy chọn." }
      ] };
    }
    if (wd === 0) {
      var part = week % 2 === 1 ? "Section 1-2" : "Section 3-4";
      var ref = slot(Math.floor((week - 1) / 2));
      return { sk: "listen", sub: ref + " · " + part + (week === 1 ? " · lấy mốc ban đầu" : ""), blocks: wrapBlocks([
        { id: "l1", s: "10:45", e: "11:10", t: "Làm " + part, d: ref + ". Bấm giờ, nghe một lần, không tua lại." },
        { id: "l2", s: "11:10", e: "11:20", t: "Chữa bài với transcript", d: "Nghe lại từng câu sai và ghi lý do: không nghe ra từ, nghe được nhưng không hiểu, hay dính bẫy." },
        { id: "l3", s: "11:20", e: "11:25", t: "Shadowing", d: "Chọn 1 đoạn khó, nghe một câu rồi nhại ngay theo cùng tốc độ và ngữ điệu." }
      ]) };
    }
    if (wd === 2) {
      if (week === 1) {
        return { sk: "speak", sub: "Buổi chẩn đoán: nói tự do 3-5 phút để biết lỗi nào cần sửa trước.", blocks: wrapBlocks([
          { id: "s1", s: "10:45", e: "10:55", t: "Chọn chủ đề", d: "Giới thiệu bản thân, công việc nghệ sĩ, mục tiêu học tiếng Anh. Ghi vài từ khóa, chưa viết thành câu." },
          { id: "s2", s: "10:55", e: "11:10", t: "Ghi âm 3-5 phút nói tự do", d: "Không chuẩn bị câu chữ, không tra từ. Bật dictation trên điện thoại để có transcript." },
          { id: "s3", s: "11:10", e: "11:25", t: "Gửi transcript cho Claude", d: "Chưa cần tự sửa. Mục tiêu là có mốc ban đầu cho độ trôi chảy, từ vựng, ngữ pháp." }
        ]) };
      }
      if (week >= 13) {
        return { sk: "speak", sub: "Tình huống thật: phỏng vấn, họp, thuyết trình ngắn, nói về nghề vocal producer.", blocks: wrapBlocks([
          { id: "s1", s: "10:45", e: "10:55", t: "Chọn tình huống", d: "Nhờ Claude đóng vai người nước ngoài. Ghi vài từ khóa cần dùng." },
          { id: "s2", s: "10:55", e: "11:10", t: "Nói 10-15 phút", d: "Ghi âm hoặc trao đổi trực tiếp, không dừng để tra từ. Khựng thì dùng filler rồi nói tiếp." },
          { id: "s3", s: "11:10", e: "11:25", t: "Nghe lại và nói lần 2", d: "Chép chỗ khựng hoặc sai, nói lại. Gửi transcript cho Claude để sửa." }
        ]) };
      }
      var focus = ["Part 3 · 3 câu mở rộng", "Part 1 · 5 câu ngắn", "Part 2 · 2 cue card, nói liền 2 phút"][week % 3];
      return { sk: "speak", sub: "Practical IELTS Speaking · " + focus, blocks: wrapBlocks([
        { id: "s1", s: "10:45", e: "10:55", t: "Chuẩn bị ý", d: "Chọn 5 câu hỏi (" + focus + "). Ghi vài từ khóa, chưa viết thành câu." },
        { id: "s2", s: "10:55", e: "11:10", t: "Ghi âm", d: "Nói liền, không dừng để sửa. Khựng thì dùng filler (well, the thing is... / let me think...) rồi nói tiếp." },
        { id: "s3", s: "11:10", e: "11:25", t: "Nghe lại và nói lần 2", d: "Chép chỗ khựng hoặc sai, nói lại. Gửi transcript cho Claude để sửa." }
      ]) };
    }
    if (wd === 4) {
      var r = week - 1;
      var rref = "Cambridge " + BOOKS[Math.floor(r / 12) % 3] + " · Test " + (Math.floor((r % 12) / 3) + 1) + " · Passage " + (r % 3 + 1);
      return { sk: "read", sub: rref + (week === 1 ? " · lấy mốc ban đầu" : ""), blocks: wrapBlocks([
        { id: "r1", s: "10:45", e: "11:10", t: "Làm 1 passage", d: rref + ". Bấm giờ, không tra từ điển." },
        { id: "r2", s: "11:10", e: "11:20", t: "Chữa bài, chọn 10 cụm", d: "Với mỗi câu sai, tìm đúng câu trong bài chứa đáp án. Chọn 10 cụm có ích." },
        { id: "r3", s: "11:20", e: "11:25", t: "Paraphrase 3 câu khó", d: "Chọn 3 câu dài hoặc khó, diễn đạt lại bằng lời của mình." }
      ]) };
    }
    /* wd === 5: thứ 7, Writing */
    var task = week % 2 === 1 ? 2 : 1;
    var wref = slot(Math.floor((week - 1) / 2));
    return { sk: "write", sub: "Task " + task + " · " + wref + (week === 1 ? " · bài chẩn đoán, viết như chưa chuẩn bị" : ""), blocks: wrapBlocks([
      { id: "w1", s: "10:45", e: "11:15", t: "Viết Task " + task, d: (task === 2 ? "Lập dàn ý 5 phút rồi viết. " : "Mô tả xu hướng rồi so sánh, đủ 150 từ. ") + "Bấm giờ 30 phút, không tra từ điển." },
      { id: "w2", s: "11:15", e: "11:25", t: "Rà lỗi và gửi chấm", d: "Rà theo tab Lỗi sai, dán bài cho Claude chấm theo 4 tiêu chí. Sau đó ghi lỗi chính vào sổ." }
    ]) };
  }

  function phase(w) { return w <= 4 ? "Phục hồi nền tảng" : w <= 12 ? "Tăng tốc" : "Dùng thật"; }

  window.Plan = { SK: SK, plan: plan, phase: phase, DEFAULT_START: "2026-11-16" };
})();
