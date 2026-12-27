import { tr } from '../language.ts'
import type { Scenario, Step, Unit } from '../schema.ts'
import { edge, metric, node } from '../diagram/parts.ts'

const repair = 'coordinator/Services/Implementations/ReplicaRepairService.cs'
const catalog = 'coordinator/Repositories/Implementations/ManifestRepository.cs'
const manager = 'coordinator/Services/Implementations/NodeManager.cs'
const blocked = metric(tr('Đọc Node 2', 'Read Node 2'), tr('Bị chặn', 'Blocked'), 'red')

function sample(id: string, label: string, step: Omit<Step, 'name' | 'evidence'>) {
  return { id, label, step: { ...step, name: label, evidence: 'Mô phỏng' as const } }
}

function isolated(x: number, y: number, badge: string): Unit {
  return node('n2', x, y, { status: 'repair', badge,
    detail: tr('Node 2 vẫn trả lời kiểm tra trạng thái. Coordinator chưa chọn máy này để tìm luật cho tới khi xác minh xong.', 'Node 2 still responds to health checks. The Coordinator keeps it out of search until verification is complete.') })
}

function inventory(dry: boolean) {
  return sample(dry ? 'dry' : 'inventory', dry ? tr('Chỉ kiểm tra', 'Check only') : tr('Đối chiếu', 'Verify'), {
    title: dry ? tr('Kiểm tra mà chưa ghi', 'Check without writing') : tr('Node 2 thiếu vector 900002', 'Node 2 is missing vector 900002'),
    body: dry
      ? tr('Coordinator đối chiếu danh sách của Node 2 với DB luật và báo thiếu ID 900002. Lượt kiểm tra dừng trước khi lấy vector từ Node 3.', 'The Coordinator compares the ID list from Node 2 with the law database and reports that ID 900002 is missing. The check stops before fetching the vector from Node 3.')
      : tr('DB luật cho biết Node 2 cần giữ hai vector. Coordinator kiểm tra danh sách ID và đọc lại vector 900001 để xác nhận đúng cụm. Chỉ còn thiếu 900002.', 'The law database expects Node 2 to hold two vectors. The Coordinator checks the ID list and reads vector 900001 back to verify its cluster. Only 900002 is missing.'),
    note: dry
      ? tr('Chế độ kiểm tra (dry-run) giữ nguyên dữ liệu và trạng thái cách ly.', 'A dry run leaves both the data and the quarantine status unchanged.')
      : tr('PostgreSQL lưu ID và cụm của từng đoạn luật. Vector cần chép nằm trên node giữ bản sao.', 'PostgreSQL stores the ID and cluster for each passage. The vector to copy is on the node holding the replica.'),
    source: repair,
    metrics: [metric(tr('Cần có', 'Expected'), '2 ID'), metric(tr('Thiếu', 'Missing'), '900002', 'orange'), dry ? metric(tr('Đã chép', 'Copied'), '0') : metric(tr('Đúng cụm', 'Correct cluster'), '1 ID', 'green')],
    scene: {
      nodes: [node('coord', 21, 50, { badge: dry ? 'Dry-run' : tr('Thiếu 1 ID', '1 ID missing') }),
        node('laws', 79, 24, { badge: '2 ID' }), isolated(79, 76, tr('Còn 900001', '900001 left'))],
      edges: [edge('coord', 'laws', 0), edge('laws', 'coord', 1, 'response'),
        edge('coord', 'n2', 2), edge('n2', 'coord', 3, 'response'),
        edge('coord', 'n2', 4), edge('n2', 'coord', 5, 'response')],
    },
  })
}

function copy(outcome: 'copied' | 'missing' | 'source' | 'target') {
  const wrote = outcome === 'copied' || outcome === 'target'
  const success = outcome === 'copied'
  const [label, title, body, note] = {
    copied: [tr('Chép bù', 'Copy missing data'), tr('Chép từ Node 3 sang Node 2', 'Copy from Node 3 to Node 2'),
      tr('Coordinator lấy vector 900002 từ Node 3, kiểm tra cụm rồi ghi sang Node 2. Sau khi Node 2 xác nhận, Coordinator đọc lại và so từng giá trị với bản nguồn.', 'The Coordinator fetches vector 900002 from Node 3, checks its cluster and writes it to Node 2. Once Node 2 acknowledges the write, the Coordinator reads it back and compares each value with the source.'),
      tr('Chỉ tính là chép thành công khi đúng ID, đúng cụm và vector khớp. Không cần chạy lại BGE-M3.', 'A copy succeeds only if the ID, cluster and vector values match. There is no need to run BGE-M3 again.')],
    missing: [tr('Mất cả hai bản', 'Both copies lost'), tr('Cả hai node đều thiếu 900002', 'Both nodes are missing 900002'),
      tr('Node 3 cũng thiếu ID 900002. Lượt chép giữa hai node dừng lại. Hệ thống giữ Node 2 cách ly để kiểm tra nguồn phục hồi khác.', 'Node 3 is also missing ID 900002. The transfer stops. Node 2 remains in quarantine while the system checks other recovery sources.'),
      tr('Xem phần Sao lưu và phục hồi để thử tìm bản lưu đúng ID, cụm và mã SHA-256. Nếu thiếu nguồn tin cậy, hệ thống giữ cách ly.', 'Open Backup and recovery to look for a backup with the right ID, cluster and SHA-256 hash. Without a trusted source, the node stays in quarantine.')],
    source: [tr('Sai bản nguồn', 'Invalid source'), tr('Dừng trước khi chép', 'Stop before copying'),
      tr('Ở chế độ ghim kho, Coordinator so mã kiểm tra SHA-256 của vector 900002 trên Node 3 với mã lưu trong DB luật. Hai mã khác nhau nên lô này dừng trước khi ghi.', 'With the store pinned, the Coordinator compares the SHA-256 hash of vector 900002 on Node 3 with the hash in the law database. The hashes differ, so this batch stops before writing.'),
      tr('Cùng ID chưa đảm bảo cùng nội dung. Cần kiểm tra lại bản nguồn trên Node 3.', 'Matching IDs alone do not guarantee identical content. Recheck the source on Node 3.')],
    target: [tr('Sai bản chép', 'Invalid copy'), tr('Đã ghi nhưng đọc lại không khớp', 'Read-back mismatch after a write'),
      tr('Node 2 xác nhận đã ghi vector 900002. Khi đọc lại, Coordinator thấy giá trị khác bản nguồn ở Node 3 nên vẫn chặn truy vấn tới Node 2.', 'Node 2 acknowledges the write of vector 900002. When the Coordinator reads it back, the values differ from the source on Node 3, so Node 2 remains blocked from search.'),
      tr('Kiểm tra dữ liệu trên Node 2 và khôi phục bản đúng trước khi xác minh lại.', 'Check the data on Node 2 and restore the correct copy before verifying again.')],
  }[outcome]
  const edges = [edge('coord', 'n3', 0), edge('n3', 'coord', 1, wrote ? 'response' : 'error')]
  if (wrote) edges.push(edge('coord', 'n2', 2, 'write'), edge('n2', 'coord', 3, 'response'),
    edge('coord', 'n2', 4), edge('n2', 'coord', 5, success ? 'response' : 'error'))
  return sample(outcome, label, {
    title, body, note, source: repair,
    metrics: [metric(tr('Đã xác minh', 'Verified'), success ? '1 / 1' : '0 / 1', success ? 'green' : 'red'),
      metric(tr('Lượt ghi', 'Writes'), wrote ? '1' : '0'), blocked],
    scene: {
      nodes: [
        node('coord', 21, 50, { badge: success ? tr('Đã kiểm', 'Verified') : tr('Dừng', 'Stop'), tone: success ? 'purple' : 'red' }),
        node('n3', 79, 24, { badge: wrote ? tr('Có 900002', 'Has 900002') : outcome === 'missing' ? tr('Thiếu ID', 'Missing ID') : tr('Sai dữ liệu', 'Wrong data'), tone: wrote ? 'green' : 'red' }),
        isolated(79, 76, success ? tr('Đã khớp', 'Matched') : wrote ? tr('Sai dữ liệu', 'Wrong data') : tr('Chưa ghi', 'No write yet')),
      ], edges,
    },
  })
}

function commit(result: 'ready' | 'changed' | 'save') {
  const ok = result === 'ready'
  const changed = result === 'changed'
  const edges = changed ? [edge('n2', 'coord', 0, 'heartbeat'), edge('coord', 'state', 1, 'idle')]
    : [edge('coord', 'state', 0, 'write'), edge('state', 'coord', 1, ok ? 'response' : 'error')]
  if (ok) edges.push(edge('coord', 'n2', 2), edge('n2', 'coord', 3, 'response'))
  return sample(result, ok ? tr('Mở lại', 'Reopen') : changed ? tr('UUID đổi', 'UUID changed') : tr('Lỗi lưu tệp', 'Save failed'), {
    title: ok ? tr('Node 2 nhận truy vấn trở lại', 'Node 2 can serve queries again') : changed ? tr('Thư mục đổi giữa lúc sửa', 'Directory changed during repair') : tr('Không lưu được trạng thái', 'Could not save state'),
    body: ok
      ? tr('Dữ liệu đã đủ và mã thư mục (UUID) vẫn khớp lúc bắt đầu sửa. Coordinator lưu UUID và bỏ cách ly. Cụm 10 lại có hai bản đọc được.', 'All data is present and the directory UUID still matches the one recorded at the start of the repair. The Coordinator saves the UUID and lifts the quarantine. Cluster 10 has two readable copies again.')
      : changed
        ? tr('Node 2 báo mã thư mục (UUID) mới trong lúc sửa. Kết quả vừa kiểm thuộc thư mục cũ nên Coordinator giữ Node 2 cách ly.', 'Node 2 reports a new directory UUID during repair. The verification applied to the old directory, so the Coordinator keeps Node 2 in quarantine.')
        : tr('Ở chế độ ghim kho, nếu đĩa của Coordinator đầy, việc lưu UUID thất bại. Coordinator giữ mã cũ trong bộ nhớ và tiếp tục cách ly Node 2.', 'With the store pinned, a full disk on the Coordinator prevents it from saving the UUID. It retains the previous UUID in memory and keeps Node 2 in quarantine.'),
    note: ok
      ? tr('Mỗi truy vấn chỉ cần một bản. Ví dụ này chọn Node 2, nhưng Coordinator vẫn có thể chọn Node 3 theo tải.', 'Each query needs only one copy. This example uses Node 2, but the Coordinator can still select Node 3 based on load.')
      : changed ? tr('Cần đối chiếu lại thư mục mới. Node 3 vẫn phục vụ cụm 10.', 'The new directory needs verification. Node 3 continues to serve cluster 10.')
        : tr('Với cấu hình mặc định, lỗi lưu UUID được ghi vào nhật ký và Node 2 vẫn có thể nhận truy vấn.', 'With default settings, the system logs the UUID save error and Node 2 can still serve queries.'),
    source: manager,
    metrics: [metric(tr('Bản đọc được', 'Readable copies'), ok ? '2 / 2' : '1 / 2', ok ? 'green' : 'orange'),
      ok ? metric('Node 2', tr('Cho đọc', 'Reads enabled'), 'green') : blocked, metric(tr('Đọc tại', 'Read at'), ok ? 'Node 2' : 'Node 3')],
    scene: {
      nodes: [
        node('coord', 21, 50),
        node('diskItem', 79, 24, { id: 'state', label: tr('Tệp trạng thái', 'State file'),
          badge: ok ? tr('Đã lưu', 'Saved') : changed ? tr('Bỏ qua', 'Bypass') : tr('Lỗi ghi', 'Write error'), tone: ok ? 'green' : changed ? 'slate' : 'red',
          detail: tr('Tệp cluster-state-v3.json trên máy Coordinator lưu mã thư mục dữ liệu đã xác minh. Vector luật nằm trên Storage Node.', 'The cluster-state-v3.json file on the Coordinator stores verified data directory IDs. Storage nodes hold the legal passage vectors.') }),
        ok ? node('n2', 79, 76, { badge: tr('Cho đọc', 'Reads enabled'), tone: 'green' }) : isolated(79, 76, changed ? tr('UUID đổi', 'UUID changed') : tr('Cách ly', 'Quarantine')),
      ], edges,
    },
  })
}

// The first item of each group is the success path. Alternatives only
// change that stage of the illustration and never issue a network request.
export const recoveryCases = [
  [
    sample('quarantine', tr('Cách ly', 'Quarantine'), {
      title: tr('Tạm đọc từ Node 3', 'Read from Node 3 for now'),
      body: tr('Node 2 khởi động lại với mã thư mục dữ liệu (UUID) mới. Coordinator tạm cách ly Node 2 và đọc cụm 10 từ bản sao trên Node 3.', 'Node 2 restarts with a new data directory UUID. The Coordinator temporarily quarantines Node 2 and reads cluster 10 from the replica on Node 3.'),
      note: tr('WARM nghĩa là node đã nạp xong dữ liệu trên đĩa. Coordinator còn phải kiểm tra xem dữ liệu có đủ hay không.', 'WARM means the node has finished loading data from disk. The Coordinator still needs to check whether the data is complete.'),
      source: 'coordinator/Services/Implementations/HeartbeatPolicy.cs',
      metrics: [metric('Node 2', 'WARM'), blocked, metric(tr('Đọc tại', 'Read at'), 'Node 3', 'green')],
      scene: {
        nodes: [node('coord', 21, 50), isolated(79, 24, tr('UUID mới', 'New UUID')), node('n3', 79, 76, { badge: tr('Đọc #10', 'Read #10'), tone: 'green' })],
        edges: [edge('n2', 'coord', 0, 'heartbeat'), edge('coord', 'n3', 1), edge('n3', 'coord', 2, 'response')],
      },
    }),
    sample('legacy', tr('Kho mặc định', 'Default store'), {
      title: tr('Kiểm tra theo ID và cụm', 'Check IDs and clusters'),
      body: tr('Ghim kho mặc định tắt. Coordinator dựa vào danh sách đoạn luật đã có vector trong PostgreSQL để tìm ID thiếu trên Node 2.', 'Store pinning is off by default. The Coordinator finds missing IDs on Node 2 using the list of vectorized passages in PostgreSQL.'),
      note: tr('Với vector đã có, hệ thống kiểm tra ID và cụm. Với vector vừa chép, hệ thống còn so nội dung với bản nguồn.', 'For existing vectors, the system checks the ID and cluster. For new copies, it also compares the values with the source.'),
      source: repair,
      metrics: [metric(tr('Ghim kho', 'Store pinning'), tr('Tắt', 'Off')), metric(tr('Đối chiếu', 'Verify'), tr('ID và cụm', 'ID and cluster')), metric(tr('Đọc lại', 'Read back'), tr('Có', 'Yes'))],
      scene: {
        nodes: [node('coord', 21, 50), node('laws', 79, 24, { badge: tr('Đã có vector', 'Vector available') }), isolated(79, 76, 'ListIds')],
        edges: [edge('coord', 'laws', 0), edge('laws', 'coord', 1, 'response'), edge('coord', 'n2', 2), edge('n2', 'coord', 3, 'response')],
      },
    }),
    sample('pinned', tr('Kho đã ghim', 'Pinned store'), {
      title: tr('Kiểm tra thêm nội dung vector', 'Also verify vector values'),
      body: tr('Ghim kho nghĩa là cố định bộ dữ liệu và mô hình được phép dùng. Coordinator đọc danh mục trong DB luật để kiểm tra cả mã SHA-256 của từng vector.', 'Pinning a store fixes the allowed dataset and model. The Coordinator reads the catalog in the law database to verify the SHA-256 hash of each vector.'),
      note: tr('Đây là chế độ tùy chọn. Node phải báo đúng thế hệ dữ liệu và phiên bản ảnh chụp (snapshot_epoch).', 'This mode is optional. The node must report the correct data generation and snapshot version (snapshot_epoch).'),
      source: repair,
      metrics: [metric(tr('Ghim kho', 'Store pinning'), tr('Bật', 'On')), metric(tr('Đối chiếu', 'Verify'), 'SHA-256'), blocked],
      scene: {
        nodes: [node('coord', 21, 50), node('laws', 79, 24, { badge: tr('Mã gốc', 'Reference hash') }), isolated(79, 76, tr('Đọc vector', 'Read vectors'))],
        edges: [edge('coord', 'laws', 0), edge('laws', 'coord', 1, 'response'), edge('coord', 'n2', 2), edge('n2', 'coord', 3, 'response')],
      },
    }),
    sample('marker', tr('Sai kho', 'Wrong store'), {
      title: tr('Dữ liệu thuộc thế hệ khác', 'Different data generation'),
      body: tr('Bộ dữ liệu đã ghim khác bộ dữ liệu trong DB luật. Coordinator dừng trước khi lấy danh sách ID của Node 2 để tránh chép nhầm.', 'The pinned dataset differs from the one in the law database. The Coordinator stops before requesting the ID list from Node 2 to avoid copying the wrong data.'),
      note: tr('Cần kiểm tra lại cấu hình kho và kết nối PostgreSQL trước khi sửa tiếp.', 'Check the store configuration and the PostgreSQL connection before continuing the repair.'),
      source: catalog,
      metrics: [metric(tr('Kho ghim', 'Pinned store'), tr('Sai', 'Invalid'), 'red'), metric(tr('Đã chép', 'Copied'), '0'), blocked],
      scene: {
        nodes: [node('coord', 21, 50), node('laws', 79, 24, { badge: tr('Khác thế hệ', 'Generation mismatch'), tone: 'red' }), isolated(79, 76, tr('Cách ly', 'Quarantine'))],
        edges: [edge('coord', 'laws', 0), edge('laws', 'coord', 1, 'error'), edge('coord', 'n2', 2, 'idle')],
      },
    }),
  ],
  [
    inventory(false), inventory(true),
    sample('existing', tr('Đủ ID, sai dữ liệu', 'All IDs, wrong data'), {
      title: tr('Vector đã có nhưng sai nội dung', 'A stored vector has incorrect values'),
      body: tr('Ở chế độ ghim kho, Node 2 có đủ hai ID nhưng mã SHA-256 của vector 900002 khác mã trong DB luật. Coordinator giữ Node 2 cách ly.', 'With the store pinned, Node 2 has both IDs, but the SHA-256 hash of vector 900002 differs from the one in the law database. The Coordinator keeps Node 2 in quarantine.'),
      note: tr('Hệ thống chỉ tự chép bù ID thiếu. Cần xử lý bản sai trước khi kiểm tra lại.', 'Only missing IDs are copied automatically. Fix the incorrect copy before checking again.'),
      source: repair,
      metrics: [metric(tr('ID có mặt', 'IDs present'), '2 / 2'), metric(tr('Sai byte', 'Byte mismatch'), '1', 'red'), blocked],
      scene: {
        nodes: [node('coord', 21, 50), node('laws', 79, 24, { badge: tr('Mã gốc', 'Reference hash') }), isolated(79, 76, 'Sai 900002')],
        edges: [edge('coord', 'laws', 0), edge('laws', 'coord', 1, 'response'),
          edge('coord', 'n2', 2), edge('n2', 'coord', 3, 'response'), edge('coord', 'n2', 4), edge('n2', 'coord', 5, 'error')],
      },
    }),
    sample('locked', tr('Kho đang bận', 'Store busy'), {
      title: tr('Có lượt nạp chưa hoàn tất', 'An ingestion job is still running'),
      body: tr('Ở chế độ ghim kho, một lượt nạp đang giữ khóa trong PostgreSQL. Chờ quá 3 giây mà chưa lấy được khóa, Coordinator dừng lượt sửa.', 'With the store pinned, an ingestion job holds a PostgreSQL lock. The Coordinator stops the repair if it cannot acquire the lock within 3 seconds.'),
      note: tr('Node 2 vẫn bị cách ly. Khi kho hết bận, Coordinator có thể đối chiếu lại.', 'Node 2 remains in quarantine. The Coordinator can check again once the store is available.'),
      source: catalog,
      metrics: [metric(tr('Chờ khóa', 'Lock wait'), tr('3 giây', '3 seconds'), 'orange'), metric(tr('Đã chép', 'Copied'), '0'), blocked],
      scene: {
        nodes: [node('coord', 21, 50), node('laws', 79, 24, { badge: tr('Đang khóa', 'Locked'), status: 'busy', tone: 'orange' }), isolated(79, 76, tr('Chờ sửa', 'Awaiting repair'))],
        edges: [edge('coord', 'laws', 0), edge('laws', 'coord', 1, 'error'), edge('coord', 'n2', 2, 'idle')],
      },
    }),
  ],
  [copy('copied'), copy('missing'), copy('source'), copy('target')],
  [
    commit('ready'), commit('changed'), commit('save'),
    sample('cache', tr('Trúng L2', 'L2 hit'), {
      title: tr('Có vector câu hỏi, thiếu dữ liệu luật', 'Query vector available, law data unavailable'),
      body: tr('Embedding vừa khởi động lại. L1 trống, L2 còn vector câu hỏi. Lượt này chỉ tra cụm 10 nhưng cả Node 2 và Node 3 đều chưa cho đọc.', 'The embedding service has just restarted. L1 is empty, but L2 still holds the query vector. This search targets only cluster 10. Neither Node 2 nor Node 3 is open for reads.'),
      note: tr('Tra cứu trả HTTP 503 vì hết tuyến đọc. Cache câu hỏi không thể thay thế bản sao dữ liệu luật.', 'Search returns HTTP 503 because no read routes remain. The query cache cannot replace replicas of legal data.'),
      source: 'coordinator/Controllers/SearchController.cs',
      metrics: [metric(tr('Nguồn', 'Source'), 'L2', 'teal'), metric(tr('Tuyến', 'Routes'), '0 / 1', 'red'), metric('HTTP', '503', 'red')],
      scene: {
        nodes: [node('coord', 15, 50), node('embed', 49, 28, { label: 'API gRPC' }),
          node('l1', 83, 23, { badge: tr('RAM trống', 'RAM empty') }), node('l2', 83, 74, { badge: tr('Còn hạn', 'Valid') }),
          node('n2', 35, 77, { id: 'copies', label: tr('Node 2 và 3', 'Nodes 2 and 3'), status: 'repair', badge: tr('Chưa đọc', 'No reads yet'),
            detail: tr('Cả hai máy giữ cụm 10 chưa được xác minh trong phiên này.', 'Neither host holding cluster 10 has been verified in this session.') })],
        edges: [edge('coord', 'embed', 0), edge('embed', 'l1', 1), edge('l1', 'embed', 2, 'response'),
          edge('embed', 'l2', 3), edge('l2', 'embed', 4, 'response'), edge('embed', 'l1', 5, 'write'),
          edge('embed', 'coord', 6, 'response'), edge('coord', 'copies', 7, 'idle')],
        zones: [{label: 'Embedding', ids: ['embed', 'l1', 'l2'], tone: 'purple'}],
      },
    }),
  ],
]

export const recovery: Scenario = {
  id: 'recovery', lab: 'recovery', title: tr('Khôi phục dữ liệu', 'Data recovery'),
  summary: tr('Còn một bản trên Node 3. Chép bù cho Node 2 rồi kiểm tra trước khi mở lại.', 'One copy remains on Node 3. Copy it to Node 2 and verify it before reopening reads.'),
  steps: recoveryCases.map(group => group[0].step),
}
