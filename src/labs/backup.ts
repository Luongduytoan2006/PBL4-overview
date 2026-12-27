import { tr } from '../language.ts'
import type { Scenario } from '../schema.ts'
import { edge, metric, node } from '../diagram/parts.ts'

const recovery = 'coordinator/Operations/VectorRecovery.cs'
const job = (x: number, y: number) => node('be', x, y, {
  id: 'job', label: tr('Tác vụ sao lưu', 'Backup job'),
  detail: tr('Tác vụ khóa ghi, xuất DB luật, đối chiếu các bản vector rồi kiểm tra bộ dữ liệu trước khi công bố.', 'The job locks writes, exports the law database, compares vector copies and verifies the backup before publishing it.'),
})

export const backup: Scenario = {
  id: 'backup', lab: 'backup', title: tr('Sao lưu và phục hồi', 'Backup and restore'),
  summary: tr('So sánh bù một vector với việc đưa toàn bộ dữ liệu luật về một mốc cũ.', 'Compare repairing a single vector with restoring the entire legal collection to an earlier point.'),
  steps: [
    {
      name: tr('Sao lưu', 'Backup'), title: tr('Một bộ lưu những gì?', 'What does a backup include?'),
      body: tr('Tác vụ tạm khóa ghi, xuất DB luật và tâm cụm rồi đối chiếu ba node. Mỗi ID có hai bản khớp nhau nên kho chỉ cần lưu một vector và vị trí của cả hai bản.', 'The job pauses writes, exports the law database and centroids, then checks all three nodes. Each ID has two matching copies, so the archive stores one vector and both locations.'),
      note: tr('Vẫn có thể tra cứu khi sao lưu. Nếu thiếu một node hoặc dữ liệu lệch, tác vụ dừng và giữ các mốc trước. Tài khoản và hội thoại nằm ngoài bộ này.', 'Search remains available during backup. If any node is missing or the data differs, the job stops and keeps the older backups. Accounts and chats live elsewhere.'),
      evidence: 'Mô phỏng', source: 'scripts/backup/backup.py',
      metrics: [metric(tr('DB luật', 'Law DB'), '1'), metric('Node', '3 / 3'), metric(tr('Mỗi ID', 'Per ID'), tr('2 bản → 1', '2 copies → 1'))],
      scene: {
        nodes: [node('laws', 12, 10), node('n1', 12, 37), node('n2', 12, 64), node('n3', 12, 91),
          job(50, 50), node('vault', 87, 50, { badge: tr('Máy 2', 'Host 2') })],
        edges: [edge('laws', 'job', 0, 'write'), ...['n1', 'n2', 'n3'].map(id => edge(id, 'job', 1, 'write')), edge('job', 'vault', 2, 'write')],
      },
    },
    {
      name: tr('Giữ 5 mốc', '5 backups'), title: tr('Bộ thứ sáu đã kiểm tra xong', 'The sixth backup passed verification'),
      body: tr('Ví dụ kho đã có năm bộ. Tác vụ kiểm tra bộ mới trên máy 2 rồi công bố. Sau đó mới bỏ bộ cũ nhất, nên kho vẫn còn năm mốc hợp lệ.', 'The archive already holds five backups. The job verifies the new one on the second host and publishes it before retiring the oldest. Five valid restore points remain.'),
      note: tr('Mặc định sao lưu lúc 0h, 6h, 12h và 18h theo giờ Việt Nam. Nếu bộ thứ sáu lỗi, cả năm bộ cũ vẫn ở nguyên trong kho.', 'Backups run at midnight, 06:00, noon and 18:00 Vietnam time by default. If the sixth backup fails, all five earlier copies stay intact.'),
      evidence: 'Mô phỏng', source: 'scripts/backup/remote_store.py',
      metrics: [metric(tr('Trước', 'Before'), '1 – 5'), metric(tr('Đã kiểm', 'Verified'), tr('Bộ 6', 'Set 6'), 'green'), metric(tr('Sau', 'After'), '2 – 6')],
      scene: {
        nodes: [job(14, 50), node('diskItem', 50, 50, { id: 'temp', label: tr('Vùng tạm', 'Staging'), badge: tr('Bộ 6', 'Set 6'),
          detail: tr('Máy lưu kiểm tra từng tệp trước khi công bố mốc mới.', 'The backup host checks each file before publishing a restore point.') }), node('vault', 86, 50, { badge: '5 / 5' })],
        edges: [edge('job', 'temp', 0, 'write'), edge('temp', 'job', 1, 'response'), edge('temp', 'vault', 2, 'write')],
      },
    },
    {
      name: tr('Bù theo ID', 'Restore by ID'), title: tr('Cả hai node đều thiếu một ID', 'The same ID is missing on both nodes'),
      body: tr('Quản trị viên đã xác nhận thay hai kho trống trên Node 2 và Node 3. Cả hai cần ID minh họa 900002 của cụm 10. Coordinator tìm được bản lưu đúng ID, cụm và mã SHA-256 trong danh mục hiện tại. Hệ thống ghi bù rồi đọc lại cả hai bản.', 'An administrator has confirmed empty replacement stores on Nodes 2 and 3. Both need example ID 900002 in cluster 10. The Coordinator finds a backup matching the current ID, cluster and SHA-256 digest. It writes both copies and reads them back.'),
      note: tr('Các đoạn luật mới hơn mốc lưu vẫn còn. Nếu chỉ Node 2 thiếu, hệ thống ưu tiên chép từ Node 3.', 'Passages added after the backup remain available. If only Node 2 needs a copy, the system prefers to read it from Node 3.'),
      evidence: 'Mô phỏng', source: recovery,
      metrics: [metric('ID', '900002'), metric(tr('Nguồn', 'Source'), tr('Bản lưu', 'Backup')), metric(tr('Đọc lại', 'Read back'), '2 / 2', 'green')],
      scene: {
        nodes: [node('vault', 12, 50, { badge: '900002' }), node('coord', 49, 50, { badge: tr('Khớp SHA', 'SHA match') }),
          node('n2', 86, 23, { badge: tr('Đã bù', 'Restored') }), node('n3', 86, 77, { badge: tr('Đã bù', 'Restored') })],
        edges: [edge('vault', 'coord', 0, 'response'), ...['n2','n3'].flatMap(id =>
          [edge('coord', id, 1, 'write'), edge('coord', id, 2), edge(id, 'coord', 3, 'response')])],
      },
    },
    {
      name: tr('Sinh lại', 'Regenerate'), title: tr('Backup cũng thiếu ID này', 'The backup also lacks this ID'),
      body: tr('Hai kho thay mới đã được xác nhận. Không còn bản nào của ID minh họa 900002 trong các node và mốc sao lưu phù hợp. Coordinator đọc đúng lô 8 đoạn V4 từ DB luật, kiểm tra cấu hình mô hình rồi gọi Embedding. Vector cần lấy khớp SHA-256 nên được ghi vào Node 2 và Node 3.', 'Both replacement stores have been confirmed. Neither stored replicas nor suitable backups contain ID 900002. The Coordinator loads the original V4 batch of eight passages, checks the model settings and calls Embedding. The vector matches its SHA-256 digest, so the system writes it to Nodes 2 and 3.'),
      note: tr('Chỉ ghi ID bị thiếu. Bảy đoạn còn lại giúp tái tạo lô ban đầu. Hệ thống đọc lại cả hai bản, giữ nguyên mã gốc và cụm 10.', 'Only the missing ID is written. The other seven passages reproduce the original batch. Both copies are read back with their original ID and cluster 10.'),
      evidence: 'Mô phỏng', source: recovery,
      metrics: [metric(tr('Lô gốc', 'Original batch'), tr('8 đoạn', '8 passages')), metric(tr('Cần bù', 'To restore'), '1 ID'), metric(tr('Đọc lại', 'Read back'), '2 / 2', 'green')],
      scene: {
        nodes: [node('coord', 12, 50, { badge: tr('Khớp SHA', 'SHA match') }),
          node('vault', 50, 13, { badge: tr('Thiếu ID', 'Missing ID') }), node('laws', 50, 50, { badge: tr('Lô gốc', 'Original batch') }),
          node('embed', 50, 87, { badge: tr('8 đoạn', '8 passages') }), node('n2', 88, 26, { badge: tr('Đã bù', 'Restored') }),
          node('n3', 88, 74, { badge: tr('Đã bù', 'Restored') })],
        edges: [...['vault','laws','embed'].flatMap((id, i) =>
          [edge('coord', id, 2 * i), edge(id, 'coord', 2 * i + 1, 'response')]),
          ...['n2','n3'].flatMap(id => [edge('coord', id, 6, 'write'),
            edge('coord', id, 7), edge(id, 'coord', 8, 'response')])],
      },
    },
    {
      name: tr('Sai mã', 'Mismatch'), title: tr('Vector mới khác bản gốc', 'The new vector differs from the original'),
      body: tr('Trong ví dụ thay hai kho đã xác nhận, ID minh họa 900002 được thêm sau lần sao lưu gần nhất. Cả hai bản đều mất. Khi còn văn bản gốc và đúng cấu hình mô hình, hệ thống thử sinh lại. Mã SHA-256 khác danh mục nên lượt sửa dừng trước khi ghi.', 'After confirming two replacements, we find that example ID 900002 was added after the last backup. Both copies are gone. With the original text and matching model settings the system tries to regenerate it. The SHA-256 digest differs from the catalog, so repair stops before writing.'),
      note: tr('Hai vector có thể gần nhau nhưng khác từng byte. Hệ thống giữ cách ly nếu chưa xác minh được. Không cần chạy lại K-means để tìm cụm của ID này.', 'Two vectors may be close yet differ at the byte level. The system keeps unverified data isolated. The catalog already identifies the cluster, so K-means need not run again.'),
      evidence: 'Mô phỏng', source: recovery,
      metrics: [metric(tr('Bản lưu', 'Backup'), tr('Thiếu ID', 'Missing ID')), metric('SHA-256', tr('Lệch', 'Mismatch'), 'red'), metric(tr('Đã ghi', 'Written'), '0')],
      scene: {
        nodes: [node('coord', 18, 50, { badge: tr('Dừng ghi', 'Writes blocked'), tone: 'red' }), node('vault', 79, 22, { badge: tr('Thiếu ID', 'Missing ID') }),
          node('embed', 79, 78, { badge: tr('Sinh lại', 'Regenerate') })],
        edges: [edge('coord', 'vault', 0), edge('vault', 'coord', 1, 'response'), edge('coord', 'embed', 2), edge('embed', 'coord', 3, 'response')],
      },
    },
    {
      name: tr('Toàn bộ', 'Full restore'), title: tr('Quản trị viên chọn một mốc', 'An administrator selects a restore point'),
      body: tr('Khi mất dữ liệu diện rộng, hệ thống ngừng phục vụ. Chỉ quản trị viên mới được chọn và xác nhận mốc. Tác vụ dựng thử, kiểm tra rồi thay DB luật, tâm cụm và ba kho node cùng phiên.', 'After extensive data loss the system stops serving requests. Only an administrator can select and confirm a restore point. The job stages and verifies the law database, centroids and all three stores, then replaces them as one generation.'),
      note: tr('Frontend báo bảo trì. Chỉ mở lại sau khi kiểm tra dữ liệu và dịch vụ. Dữ liệu luật thêm sau mốc đã chọn sẽ vắng trong bộ được phục hồi.', 'The frontend shows a maintenance notice. Service resumes after data and service checks. The restored collection excludes legislation added after the selected point.'),
      evidence: 'Mô phỏng', source: 'scripts/backup/activate.py',
      metrics: [metric(tr('Quyền', 'Access'), 'Admin'), metric(tr('Mốc chọn', 'Restore point'), tr('Bộ 5', 'Set 5')), metric(tr('Tra cứu', 'Search'), tr('Bảo trì', 'Maintenance'), 'orange')],
      scene: {
        nodes: [node('vault', 12, 50, { badge: tr('Bộ 5', 'Set 5') }), node('be', 49, 50, { id: 'restore', label: tr('Khôi phục', 'Restore'),
          detail: tr('Dựng vùng tạm và giữ dữ liệu cũ riêng. Nếu kiểm tra thất bại, hệ thống vẫn ở trạng thái bảo trì.', 'The job stages a restore and preserves the old data separately. A failed check keeps the system in maintenance mode.') }),
          node('laws', 86, 10), node('n1', 86, 37), node('n2', 86, 64), node('n3', 86, 91)],
        edges: [edge('vault', 'restore', 0, 'response'), ...['laws', 'n1', 'n2', 'n3'].map(id => edge('restore', id, 1, 'write'))],
      },
    },
  ],
}
