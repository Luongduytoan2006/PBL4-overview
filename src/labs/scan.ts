import { tr } from '../language.ts'
import type { Scenario, Step, Unit } from '../schema.ts'
import { edge, metric, node } from '../diagram/parts.ts'

export const triggers = { schedule: tr('Lịch 02:00', 'Scheduled 02:00'), manual: tr('Quét và sửa', 'Scan and repair'), preview: tr('Xem trước', 'Preview') }
export type Trigger = keyof typeof triggers
const examples = [tr('Đủ bản', 'All copies'), tr('Thiếu một bản', 'One missing copy'), tr('Hai kho thiếu', 'Two stores missing data'), tr('Sai nội dung', 'Wrong content'), tr('Bản dư', 'Extra copy')] as const
const reconcile = 'coordinator/Operations/StorageOperations.Reconcile.cs'

// Each example starts from an independent inventory of the same three nodes.
export function scanStep(index: number, trigger: Trigger): Step {
  const preview = trigger === 'preview'
  const scheduled = trigger === 'schedule'
  const name = examples[index]
  const n1 = node('n1', 85, 13, {badge: tr('Đủ ID', 'All IDs')})
  const n2 = node('n2', 85, 50, {badge: tr('Đủ ID', 'All IDs')})
  const n3 = node('n3', 85, 87, {badge: tr('Đủ ID', 'All IDs')})
  const nodes = [node('laws', 15, 50, {badge: tr('Danh mục', 'Catalog')}), node('coord', 49, 50), n1, n2, n3]
  const edges = [edge('laws', 'coord', 0, 'response')]
  for (const id of ['n1', 'n2', 'n3']) {
    edges.push(edge('coord', id, 1), edge(id, 'coord', 2, 'response'))
  }
  let title = tr('Hai bản của mỗi ID đều đúng', 'Both copies of each ID are correct')
  let body = tr('Coordinator đối chiếu danh sách ID trên từng node với DB luật, rồi kiểm tra cụm và mã SHA-256 của hai bản. Cả ba node đều khớp. Lượt quét kết thúc mà không ghi lại vector.', 'The Coordinator compares each node’s ID list with the law database, then checks the cluster and SHA-256 hash of both copies. All three nodes match. The scan ends without rewriting any vectors.')
  let note = tr('Heartbeat chỉ cho biết trạng thái node. Quét nhanh mặc định mỗi 15 phút kiểm tra danh sách ID. Quét sâu còn so nội dung hai bản qua mã băm.', 'Heartbeats only report node status. By default, a quick scan checks the ID list every 15 minutes. A deep scan also compares both copies using their hashes.')
  let source = reconcile
  let result = metric(tr('Kết quả', 'Result'), tr('Đạt', 'Passed'), 'green')
  function flag(unit: Unit, badge: string) {
    unit.badge = badge
    unit.tone = 'red'
    if (!preview) unit.status = 'repair'
  }
  if (name === tr('Thiếu một bản', 'One missing copy')) {
    title = preview ? tr('Node 2 thiếu ID 900002', 'Node 2 is missing ID 900002') : tr('Chép bù cho Node 2', 'Restore the missing copy on Node 2')
    body = preview
      ? tr('Node 2 thiếu ID minh họa 900002 của cụm 10. Lượt xem trước dừng ở danh sách ID. Chưa có thao tác ghi hoặc mở lại tuyến.', 'Node 2 is missing sample ID 900002 from cluster 10. The preview stops at the ID list. No writes have occurred and no routes have reopened.')
      : tr('Node 2 thiếu ID minh họa 900002 của cụm 10. Cả ba node đều kết nối và không có ID dư. Coordinator cách ly Node 2, lấy bản hợp lệ từ Node 3, ghi bù và đọc lại trước khi mở tuyến.', 'Node 2 is missing sample ID 900002 from cluster 10. All three nodes are connected and no extra IDs are present. The Coordinator quarantines Node 2, fetches the valid copy from Node 3, writes it and reads it back before reopening the route.')
    note = tr('Nếu chưa đủ ba kết nối hoặc có cả ID thiếu lẫn ID dư, hệ thống giữ cách ly kho thiếu và chờ kiểm tra.', 'If fewer than three nodes are connected or both missing and extra IDs are present, the affected store stays in quarantine pending inspection.')
    n2.badge = preview ? tr('Thiếu 1 ID', '1 ID missing') : tr('Đã đối chiếu', 'Checked')
    n2.tone = preview ? 'orange' : 'green'
    n3.badge = tr('Bản nguồn', 'Source copy')
    if (!preview) edges.push(edge('coord','n3',3), edge('n3','coord',4,'response'),
      edge('coord','n2',5,'write'), edge('coord','n2',6), edge('n2','coord',7,'response'))
    result = preview ? metric(tr('Thiếu', 'Missing'), '1 ID', 'orange') : metric(tr('Đã bù', 'Restored'), tr('1 bản', '1 copy'), 'green')
  } else if (name === tr('Hai kho thiếu', 'Two stores missing data')) {
    title = preview ? tr('Xác nhận hai kho thay mới', 'Confirm two replacement stores') : tr('Hai kho trống bất ngờ', 'Two unexpectedly empty stores')
    body = preview
      ? tr('Ba node đều kết nối, không có ID dư và chỉ hai kho trống bị thiếu dữ liệu. Quản trị viên có 2 phút để xác nhận đúng hai kho thay mới. Lượt xem trước chưa ghi gì.', 'All three nodes are connected. There are no extra IDs and only the two empty stores are missing data. The administrator has 2 minutes to confirm the two replacements. The preview has made no writes.')
      : tr('Node 2 và Node 3 vẫn kết nối nhưng cả hai kho đều trống. Chưa có xác nhận thay kho nên hệ thống chuyển sang bảo trì để quản trị viên kiểm tra. Không tự đưa cả cụm về mốc cũ.', 'Nodes 2 and 3 are still connected but both stores are empty. Without confirmation of a replacement, the system enters maintenance for inspection. It does not roll back the whole cluster automatically.')
    note = tr('Nếu dự kiến thay hai kho, hãy xem trước và xác nhận từ đầu. Với ID mất cả hai bản, xem tình huống Sao lưu và phục hồi.', 'For a planned replacement of two stores, start with a preview and confirmation. For IDs missing both copies, see Backup and recovery.')
    flag(n2, tr('Kho trống', 'Empty store'))
    flag(n3, tr('Kho trống', 'Empty store'))
    result = preview ? metric(tr('Chờ duyệt', 'Pending approval'), tr('2 phút', '2 minutes'), 'orange') : metric(tr('Tra cứu', 'Search'), tr('Bảo trì', 'Maintenance'), 'red')
  } else if (name === tr('Sai nội dung', 'Wrong content')) {
    source = 'coordinator/Operations/StorageOperations.Corruption.cs'
    title = preview ? tr('Đủ ID nhưng sai vector', 'All IDs present, incorrect vector') : tr('Thay bản sai trên Node 2', 'Replace the incorrect copy on Node 2')
    body = tr('Cả ba kho đều đủ ID. Với ID minh họa 900002, chỉ bản trên Node 3 khớp SHA-256 trong DB luật. ', 'All three stores have all expected IDs. For sample ID 900002, only the copy on Node 3 matches the SHA-256 hash in the law database. ')
      + (preview ? tr('Xem trước báo lỗi và giữ nguyên trạng thái node.', 'The preview reports the error and leaves the node state unchanged.')
        : tr('Coordinator cách ly Node 2, kiểm tra lại bản đúng ở Node 3 và phiên của hai kho. Sau đó hệ thống gỡ đúng bản sai, ghi bản tốt và đọc lại trước khi mở tuyến.', 'The Coordinator quarantines Node 2, rechecks the valid copy on Node 3 and verifies both store sessions. It removes only the incorrect copy, writes the valid one and reads it back before reopening the route.'))
    note = tr('Chỉ sửa khi xác minh được nguồn và đích. Nếu cả hai bản đều sai hoặc hai bản khác nhau mà thiếu mã gốc để phân xử, lượt quét và sửa chuyển hệ thống sang bảo trì.', 'Repairs require verified source and destination stores. If both copies are incorrect, or they differ and no reference hash is available, Scan and repair puts the system into maintenance.')
    n2.badge = preview ? tr('Lệch SHA', 'SHA mismatch') : tr('Đã sửa', 'Repaired')
    n2.tone = preview ? 'red' : 'green'
    n3.badge = tr('Khớp SHA', 'SHA match')
    if (!preview) edges.push(edge('coord','n3',3), edge('n3','coord',4,'response'),
      edge('coord','n2',5,'write'), edge('coord','n2',6), edge('n2','coord',7,'response'))
    result = preview ? metric(tr('Kết quả', 'Result'), tr('Báo lỗi', 'Report error'), 'red') : metric(tr('Đã sửa', 'Repaired'), tr('1 bản', '1 copy'), 'green')
  } else if (name === tr('Bản dư', 'Extra copy')) {
    source = 'coordinator/Operations/StorageOperations.Cleanup.cs'
    title = scheduled ? tr('Đủ điều kiện dọn bản thứ ba', 'The third copy is eligible for cleanup') : tr('Giữ nguyên bản dư', 'Keep the extra copy')
    body = tr('Cụm 10 thuộc Node 2 và Node 3. Node 1 cũng có một bản của ID minh họa 900002. ', 'Cluster 10 belongs to Node 2 and Node 3. Node 1 also holds a copy of sample ID 900002. ')
      + (scheduled ? tr('Hai lần quét đúng lịch cách nhau 24 giờ cùng thấy bản dư này. Sau khi kiểm tra lại hai bản đúng và danh tính kho, hệ thống xóa bản thứ ba rồi kiểm tra lại.', 'Two scheduled scans 24 hours apart found the same extra copy. After rechecking the two correct copies and the store identities, the system deletes the third copy and verifies the result.')
        : tr('Lượt thủ công chỉ báo bản dư. Ngay cả khi chọn Quét và sửa, hệ thống vẫn giữ bản này.', 'A manual scan only reports extra copies. Even Scan and repair leaves this copy in place.'))
    note = tr('Chỉ lượt quét sâu đúng lịch mới xét dọn. Lần đầu chỉ ghi nhận. Lượt chạy bù sau giờ hẹn không dọn. ID ngoài danh mục luôn được giữ lại.', 'Only a scheduled deep scan can remove extra copies. The first sighting is logged. A delayed catch-up run skips cleanup. IDs outside the catalog are always retained.')
    n1.badge = scheduled ? tr('Đã dọn 1', '1 removed') : tr('Dư 1 bản', '1 extra copy')
    n1.tone = scheduled ? 'green' : 'orange'
    if (scheduled) edges.push(edge('coord','n1',3,'write'), edge('coord','n1',4), edge('n1','coord',5,'response'))
    result = metric(tr('Đã dọn', 'Removed'), scheduled ? tr('1 bản', '1 copy') : tr('0 bản', '0 copies'), scheduled ? 'green' : 'orange')
  }
  return {
    name, title, body, note, source, evidence: 'Mô phỏng',
    metrics: [metric(tr('Lượt quét', 'Scan'), triggers[trigger]), metric(tr('Kết nối', 'Connection'), '3 / 3'), result],
    scene: { nodes, edges },
  }
}

export const scan: Scenario = {
  id: 'scan', lab: 'scan', title: tr('Quét toàn bộ dữ liệu', 'Scan all data'),
  summary: tr('Chọn một trường hợp rồi so sánh quét sâu lúc 02:00 với thao tác của quản trị viên.', 'Choose a case and compare the 02:00 deep scan with a manual scan by an administrator.'),
  steps: examples.map((_, index) => scanStep(index, 'schedule')),
}
