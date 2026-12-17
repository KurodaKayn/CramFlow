-- 在同一事务内依次执行，首个参数绑定服务端 hashPassword 生成的哈希。邮箱冲突时停止并回滚。
INSERT INTO users (id, email, name, password_hash)
VALUES ('2cd05dad-97c3-44bb-a07f-27d4d7c35082', 'test@cramflow.example', '测试用户', ?);

INSERT INTO projects (id, user_id, data)
WITH banks AS (
  SELECT 1 AS k, '进制转换' AS topic, '二进制数的位权与十进制转换' AS intro, '#9a7448' AS color, 'binary' AS icon
  UNION ALL SELECT 2, '数据结构', '完全二叉树与满二叉树的节点数量', '#566baa', 'network'
  UNION ALL SELECT 3, '等差数列', '根据首项、公差求通项', '#986092', 'sigma'
  UNION ALL SELECT 4, '平面几何', '矩形的边长与面积', '#b15e47', 'shapes'
  UNION ALL SELECT 5, '排列组合', '无序选取与握手问题', '#655f94', 'calculator'
  UNION ALL SELECT 6, '计算机组成', '存储容量与字节换算', '#52647a', 'cpu'
), ids AS (
  SELECT *, CONCAT('cf5eed01-21cd-4400-9100-00000000000', k) AS bank FROM banks
)
SELECT bank, '2cd05dad-97c3-44bb-a07f-27d4d7c35082', JSON_OBJECT(
  'id', bank, 'name', topic, 'description', intro, 'color', color, 'icon', icon, 'code', 'PROJECT',
  'examDate', IF(k <= 2, DATE_FORMAT(DATE_ADD(CURRENT_DATE, INTERVAL (k * 14) DAY), '%Y-%m-%d'), ''),
  'planId', IF(k <= 2, UUID(), NULL), 'daysLeft', IF(k <= 2, k * 14, 0), 'targetScore', 85,
  'questionCount', 50, 'predictedScore', 0, 'accuracy', 0, 'mastered', 0, 'highRisk', 0,
  'todayTotal', 0, 'todayDone', 0, 'dailyMinutes', 15, 'lastStudy', ''
) FROM ids;

INSERT INTO questions (id, user_id, bank_id, fingerprint, data)
WITH RECURSIVE seq(n) AS (
  SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 50
), inputs AS (
  SELECT p.id AS bank, p.user_id, JSON_UNQUOTE(JSON_EXTRACT(p.data, '$.name')) AS topic,
    CAST(RIGHT(p.id, 1) AS UNSIGNED) AS k, n + 3 AS x, MOD(n, 5) AS kind,
    MOD(n, 4) AS pos, CONCAT(LEFT(p.id, 30), LPAD(n, 5, '0'), RIGHT(p.id, 1)) AS qid
  FROM projects p CROSS JOIN seq WHERE p.user_id = '2cd05dad-97c3-44bb-a07f-27d4d7c35082'
), problems AS (
  SELECT *, CASE k
    WHEN 1 THEN CONCAT('二进制数 ', BIN(x), ' 的十进制值')
    WHEN 2 THEN CONCAT('有 ', x, ' 个叶节点、每个非叶节点均有两个孩子的二叉树的节点总数')
    WHEN 3 THEN CONCAT('首项为 5、公差为 3 的等差数列的第 ', x, ' 项')
    WHEN 4 THEN CONCAT('长为 ', x, '、宽为 3 的矩形的面积')
    WHEN 5 THEN CONCAT(x, ' 人每两人握手一次的握手总次数')
    WHEN 6 THEN CONCAT(x, ' KiB 对应的字节数') END AS prompt,
    CASE k WHEN 1 THEN x WHEN 2 THEN 2*x-1 WHEN 3 THEN 3*x+2
      WHEN 4 THEN 3*x WHEN 5 THEN (x*(x-1)) DIV 2 WHEN 6 THEN x*1024 END AS v,
    CASE k WHEN 1 THEN '从右到左将每一位乘以对应的 2 的幂再相加'
      WHEN 2 THEN CONCAT('非叶节点数比叶节点数少 1，总数为 2 × ', x, ' − 1')
      WHEN 3 THEN CONCAT('通项公式代入得 5 + (', x, ' − 1) × 3')
      WHEN 4 THEN CONCAT('面积等于长乘宽，即 ', x, ' × 3')
      WHEN 5 THEN CONCAT('每人握手后去除重复计数，即 ', x, ' × ', x-1, ' ÷ 2')
      WHEN 6 THEN CONCAT('每 KiB 有 1024 字节，因此计算 ', x, ' × 1024') END AS method
  FROM inputs
), items AS (
  SELECT *, ELT(kind+1,'single','multiple','truefalse','blank','essay') AS typ,
    CASE kind WHEN 0 THEN CONCAT(prompt, '是多少？')
      WHEN 1 THEN CONCAT('哪些算式的值等于', prompt, '？')
      WHEN 2 THEN CONCAT(prompt, '为 ', v+MOD(x,2), '。')
      WHEN 3 THEN CONCAT(prompt, '为 ____。')
      ELSE CONCAT('求', prompt, '，写出计算过程。') END AS stem,
    CASE kind WHEN 0 THEN JSON_ARRAY(CAST(v-pos AS CHAR), CAST(v-pos+1 AS CHAR), CAST(v-pos+2 AS CHAR), CAST(v-pos+3 AS CHAR))
      WHEN 1 THEN JSON_ARRAY(CONCAT(v-2,' + ',2+MOD(pos,2)), CONCAT(v+3,' − ',2+MOD(pos,2)),
        CONCAT(v-4,' + ',4+(pos DIV 2)), CONCAT(v+5,' − ',4+(pos DIV 2)))
      WHEN 2 THEN JSON_ARRAY('T','F') ELSE JSON_ARRAY() END AS opts,
    CASE kind WHEN 0 THEN JSON_ARRAY(ELT(pos+1,'A','B','C','D'))
      WHEN 1 THEN JSON_ARRAY(IF(MOD(pos,2)=0,'A','B'), IF(pos<2,'C','D'))
      WHEN 2 THEN JSON_ARRAY(IF(MOD(x,2)=0,'T','F'))
      WHEN 3 THEN JSON_ARRAY(CAST(v AS CHAR))
      ELSE JSON_ARRAY(CONCAT(method, '，结果为 ', v, '。')) END AS ans
  FROM problems
)
SELECT qid, user_id, bank,
  -- 与 questionIdentity 一致，题干和选项不含英文逗号加空格。
  SHA2(REPLACE(JSON_ARRAY(typ, stem, CAST(opts AS JSON), CAST(ans AS JSON)), ', ', ','), 256),
  JSON_OBJECT('id', qid, 'bankId', bank, 'type', typ, 'stem', stem,
    'options', CAST(opts AS JSON), 'answer', CAST(ans AS JSON), 'tags', JSON_ARRAY(topic),
    'explanation', CONCAT(method, '，结果为 ', v, '。'),
    'difficulty', ELT(MOD(x,3)+1,'easy','medium','hard'),
    'mastery', 0, 'status', 'unseen', 'wrongCount', 0, 'correctStreak', 0)
FROM items;
