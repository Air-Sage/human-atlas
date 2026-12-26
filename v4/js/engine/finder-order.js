// Orders in everyday Chinese: 把皮去掉, 腰子掏出来我瞅瞅, 除了血管其他全去掉, 从脚底往上瞧瞧. A grammar, no list of sentences: a line is cut into words known here (what is
// done, to what, which side, from where) and names the finder knows; every clause becomes a row of one-letter tags, and the order is read from how they stand together. What
// is left over speaks against an order; a line about illness, one that tells or asks something is none. In doubt null: a wrong order is worse than none.
//   readOrder(raw, lex) → null | order | [order, …] (several wishes, in the order in which they are to be done)
//   order = { act, sure 0…1, say, refs: references of the finder, layers: whole layers ('*' all), where: only that much of the layers (p.r without L and R), side l r, dir (view: front back left
//     right top bottom, zoom: closer farther), plane (axial coronal sagittal off), play (a movement, or a film of the scene in refs), tour (list next previous leave or an id),
//     by (explode: system region radial; peel: next; turn: start stop; names: on off; colours: system action part natural or a colour; photo: photo ct mri off), amount, it: true = what is selected }
//   lex: norm(text) one spelling; fix(text) the same with wrong signs repaired; word(name) → references; ref(r) → { kind, zh, lay }; sound(sign) → syllables; here = id of the open scene
export const lexicon = F => ({ norm: q => F.norm(q), fix: q => F.correct(q, F.norm(q)), word: w => F.word.get(w), ref: r => F.refs.get(r), sound: c => F.sound.get(c), get here(){ return F.here || ''; } });

// tag|value|words, each brought to one spelling when it is read. Tags: . filler  ! a wish  ~ a report  N people  p may I  ? 吗  h how  q question  n not  o only  e enough  r the rest  x except  y beyond  & and  ; then  , 的
// b 把  i it  s side  d direction  l place  f from  v toward  a at  g go  k look  w keep  t turn to  c camera  L layer  u until  z complaint  # no order  V deed  S verb that needs a C  C where to  P plane  K page
// G nearer, farther  Z turn round  Y turn over  M, J movement  A, H colouring  U out  D things  W guide  X man and woman  j called
const WORDS = `
.||效果 给 我 我们 咱 咱们 俺 俺们 你 您 你们 打算 来 下 会儿 一会儿 了 着 过 得 地 呀 啊 呢 嘛 啦 哈 哦 噢 喔 嘞 咯 哟 呐 哇 诶 哎 唉 嗯 喂 嘿 儿 好 行 对 那么 这样 那样 这么 之类的 先 也 还 又 就 都 全 统统 通通 一起 一并 一股脑 现在 刚才 刚刚 首先 慢慢 轻轻 稍微 尽量 直接 顺手 重新 再次 刚 一键 屏幕 界面 原地 光溜溜 光秃秃 页面 网页 来个 一点 点 一些 些 最好 可 应该 需要 必须 的话 助手 小助手 电脑 机器人 师傅 老铁 亲 图上 画面上 屏幕上 模型 图谱 替 成 做 有 图 图像 视频 段 一段 一遍 一次 一回 遍 继续 干脆 索性 咧 伐 自己 单独的 其中 样子 的样子 方式 模式 状态 部件 零件 部分 开始 真的 听 是 资料 数据 信息 这 那 这边 那边 这里 那里 该 那种 这种 的地方 地方 位置 处 能 能够 想 跟我 来个 哎呀 全都 一块儿 点儿 就是 弄个 你好 这个 那个 这些 那些 这儿 那儿
!||快 请 麻烦 劳驾 拜托 帮 帮忙 帮个忙 给我 给我们 给咱 给咱们 替我 为我 我想 我要 想要 一下 吧 呗 赶紧 赶快 马上 立刻 麻烦你 帮我 一哈 一哈子
~||使劲 只用 有点 很 更 太 挺 好像 总 老 一直 突然 忽然 感觉 觉得 了一下 还在 正在 经常 容易 只能 只有 完 时 时候 后 以后 之前 已经 了一会 自动 快点 老是 之后 就剩
N||老师 同学 学生 孩子 大家 大伙 观众 客人 病人 患者 家长 朋友 妈妈 爸爸 爷爷 人家 别人 他们 她们 儿子 女儿 弟弟 妹妹 全班 同学们 孩子们 朋友们 小朋友 娃 奶奶 小朋友们 娃们
,||的 之
p||能不能 能否 可不可以 可否 可以 是否可以 行吗 好吗 行不 好不 成吗 中不中 行不行 好不好 可以吗 好伐
?||吗 么
h||怎么 怎么才能 怎样才能 怎么能 要怎么 该怎么
q||还是 干吗 分别 到底 还能 什么 哪 谁 多少 多久 多大 多长 多重 多高 多厚 多粗 多远 几 是不是 要不要 该不该 是否 会 怎么了 没有 干什么 干嘛 不能 一边说话 哪里 哪个 哪些 为什么 怎么回事 怎么办 会不会 有没有 还是说 或者 如果 因为 所以 正常 怎么样
j||叫什么 是什么名字 长什么样 长什么样子 什么样子 叫什么名字
n||不要 别 不用 不听 不想 不想要 甭 勿 不再 不许 不准 不需要 用不着 取消 停止 千万别 别再 不要再 不想再 先别 可别
n|不|不
o||只 只关心 只在乎 只想看 仅 光 单看 单单 单独 唯独 就要 就想 只需 专门 只要 光要 只想 就只 只需要 只是
e||就行 就好 就可以 就够 就成 即可 足够
r||别的 其他 其它 其余 剩下的 剩余的 旁的 另外的 多余的 周围的 无关的 其他器官 别的器官 其他东西 别的东西
x||除 撇开 除了 除开
y||以外 之外 以外的 之外的
&||和 跟 与 以及 及 加 同 连 外加 并 还有 连同 带上
;||然后 接着 并且 而且 同时 顺便 最后 随后 完了 再 再然后
b||把 将 让 叫
i||它 它们 他 她 这玩意 那玩意 这家伙 这东西 那东西 选中的 当前的 刚才那个 刚才的
s|l|左 左边 左侧 左面 左半边 左手边 靠左 左方
s|r|右 右边 右侧 右面 右半边 右手边 靠右 右方
s|b|左右 两边 两侧 双侧 左右两边
d|front|正面 前面 前 正前方 正脸 前方 前侧
d|back|背面 后面 反面 正后方 背影 后侧 背侧 后方
d|top|上面 顶上 顶面 正上方 顶部 高处 头顶上 顶端 上方
d|bottom|下面 底部 正下方 底面 脚下 地下 低处 下方
d|side|侧面 侧边 侧 侧身 侧着
P|coronal|前后 前后两半 竖着 竖 冠状
P|half|对半 两半 两瓣 一半 半边 一分为二 中间 两片 两块
P|axial|上下两半 上下两截 横向 平着 横断面 横切面 横截面 水平面 横着 横 水平 拦腰
P|coronal|竖向 竖直 冠状面 额状面 直着 竖切面
P|sagittal|正中间 正中 矢状面 纵向 纵着 纵切面 纵剖面 从头到脚 正中线 当中间 矢状 左右两半 左右两瓣 左右两块
l||里面 里 内 外面 旁边 一旁 一边 边 外 上 身边 跟前 表面 深处 往外 往里 内部 之间 边上
f||从 自 由 打从 沿 顺着 沿着
v||朝 往 向 对着 冲着 朝着
a||在 于
g||去 到 去往 去到 来到 找到 带到 带去 去找 去看一下 去看
g|in|进 进入 钻进 钻到 走进 飞进 潜入 穿进 深入 进到
g||找 查找 搜 搜索 查看 跳到 跳转 前往 飞到 跑到 走到 直达
k||看 端详 打量 看见 看到 看清 看清楚 瞧 瞧见 瞅 瞄 观察 观看 欣赏 见识 展示 展现 呈现 看过去 研究 认识 过目 学习 讲 介绍 认 指 看过来 指给我
w||留 保留 剩 留住 要 留下 剩下
c||镜头 视角 画面 视线 摄像机 相机 焦点 视野 角度 视图
t||转到 转向 翻到 换回 换 拉到 推到 调到 对准 聚焦 转成 调成 停在 定位 转回 变到 绕到 切到 切换到 换到 换成 切换 换个 移到 挪到
L||层 图层 每层
z||不见 看不清 挡 挡住 碍事 碍眼 遮着 遮挡 乱 多 花 眼花 点错 按错 弄错 挤 密 刺眼 暗 亮 黑 看完 看不见 看不到 挡着
#||开关 动手 对手 上手 开心 关心 放心 点心 心动 收腹 开头发 出头 露脸 丢脸 光脚 肉眼 皮带 腿毛 关系 拉伸 牙关 跳楼 跳绳 跳舞 运动员 手机 新手 二手 小心 中心 信心 耐心 伤心 决心 心情 心理 心思 心态 开口 头像 皮鞋 皮包 皮蛋 皮球 肉松 肉丸 烤肉 猪肉 牛肉 羊肉 排骨汤 骨头汤 背书 背包 牙膏 牙刷 牙医 头绳 头盔 耳机 眼镜 口罩 口红 面膜 手套 手链 手表 脚气 脚印 单位 单词 单身 中国 放假 放学 切菜 切蛋糕 门 窗 电视 空调 音乐 天气 作业 饭 菜 衣服 鞋 裤子 帽子 车 上班 下班 上学 生气 去世 去火 走路 跑步 变大 长大 长高 变小 长好 养 洗 吃 喝 练 按摩 放松 锻炼 穴 穴位 经络 不让 以免 免得 防止 避免
V|hide|去掉 去了 去除 除掉 除去 删 隐藏 隐去 藏 关 收起来 撤 移除 移走 清除 抹 擦 屏蔽 剔除 遮起来 走开 让开 躲开 滚 退下 省略 忽略 扔 丢 隐身 掏空 搬空 清空 踢掉 消失 关闭
V|show|显示 调回来 拿回来 请回来 显出 显现 露 出现 亮出来 加上 添上 补上 变回来 调出来 重现 再现 取消隐藏 放出来 盖上 盖回去 穿上 穿回去 套上 披上 蒙上 回来 恢复 还给 露出 加回来 找回来 叫回来 弄回来 搞回来
V|open|打开 翻开
V|ghost|调淡 弄淡 透明 半透明 透 虚化 虚 淡 淡化 变淡 朦胧 像玻璃一样 像玻璃 玻璃一样 玻璃状 像水晶一样 透视 若隐若现 看穿 看透 透亮 透光 模糊 变浅 浅
V|solid|不透明 实的 实心 不半透明 恢复不透明 实 实体
V|reset|还原 重置 重来 重新来 从头来 重新开始 从头开始 复原 恢复原样 恢复原状 恢复正常 初始化 归零 刷新 从头再来 恢复默认
V|undo|撤销 撤回 倒回去 反悔 上一步 撤一步 刚才不算 不算数 后退 退 回退 退回上一步 回到上一步 返回上一步 退一步
V|explode|炸 爆炸 爆开 分解 拆解 分散 散开 打散 分开 摊开 大卸八块 解体 散架 展开 拆 炸开 拆散 拆开 拆成零件 拆分
V|close|合起来 合上 合拢 合并 拼起来 收拢 聚拢 拼好 组装 拼合 合回去 合在一起 合到一起 拼回去 装起来 组合
V|cut|切一刀 切个 切成 剖切 剖成 劈成 锯成 破开 砍成 一刀 掰开 切开 剖开 来一刀 劈开 锯开
V|cut:axial|横切 横剖 横着切 拦腰切 水平切 横切一刀
V|cut:coronal|竖切 竖着切 冠状切 竖剖
V|cut:sagittal|纵切 纵剖 矢状切 侧切
V|peel|往里剥 像剥洋葱一样 剥洋葱一样 由表及里 从外到里 从外往里 从外向里 由外到里 由外往里 由外向内 从外到内 逐层 层层 一层层 一层一层 一层接一层 剥洋葱
V|peel:next|往里一层 再往里 深一层 下一层 剥一层 接着剥 继续剥 再剥 去掉一层 揭掉一层 剥掉一层 揭一层 剥深 往深
V|stop|停 暂停 停住 定住 定格 不播了 打住 停下 停下来 别动 不要动 不许动
V|play|播 演示 放一遍 放一下 放映 演 动画 动画片 小电影 电影 短片 动图 影片 录像 模拟 动起来 动态 过程 重播 表演 播放 的动作 演一遍 演一下 的过程
V|mark|高亮 高亮显示 标亮 点亮 点亮一下 亮一下 亮起来 弄亮 亮给我看
V|names|标上 标注上 标明 注明 标出 写上 写出来 标注出来 标示出来 标出来
Z||转 转圈 转圈圈 转一圈 打转 自动转 转起来 自转 旋转
Y|back|背对 转过身 转过去 转个身 转身 翻个面 翻面 翻过去 背过去 背过身 换个面 另一面 掉个头 掉头 调个头 反过来 背对着
Y|front|面对 正脸对着 正面对着 脸对着 正脸朝 正面朝 面朝 脸朝 正对着 转回来 转过来 正过来 翻过来 翻回来 转正 面对着
Y|bottom|倒过来 颠倒过来
Y|side|侧过来 侧过身 侧过去
C|out|出
C|off|掉 走 开 没 干净
C|down|下来 下去
C|out|出来 出去
C|back|回去 回 原处 原位 原来的位置 原来的地方 归位 复位 回位
C|up|上去 上来 起来
C|side|桌上 桌子上
S|h|拿 取 搬 移 挪 弄 搞 抽 掏 挖 抠 拎 提 拔 捞 端 捧 拽 扯 拉 卸 摘 抓 揪 撬 剔 分离
S|p|放 摆 装 塞 安 送 搁 归 收 安装 按 拼 插 合
S|r|剥 揭 掀 扒 脱 撕 削 刮 褪 拨
S|x|分 散
S|u|切 剖 劈 锯
@||变 用 标 涂 涂上 染 染上 弄得 弄成 搞成 搞得 改 调 恢复成 恢复到 设成 设为 恢复为 涂成 染成 变成 变得 改成 变回 变回到 改回 调回
u||为止 就停 停手
G|closer|放大 往前凑 往前凑近 放到最大 放最大 往前一点 拉近 推近 凑近 贴近 靠近 走近 离近 弄大 搞大 调大 特写 细看 近看 仔细看 近距离 近景 凑过去
G|farther|缩小 退远 退远一点 退远点 退后一点 缩到最小 往后一点 拉远 推远 离远 退后 往后退 弄小 搞小 调小 站远 走远 远景
M|bend|屈 一屈一伸 一伸一屈 一屈一直 伸 屈起来 屈伸
M|lift|抬 抬上去 抬起来 抬起 抬高
M|turn|翻 翻转 拧
M|grip|握 一握一松 一松一握 一抓一放 攥 捏 握紧 攥紧
M|kick|踢 迈 迈开
M|tip|踮 踮起 勾 勾起 绷 绷直
M|jaw|张 一张一合 一开一合 一开一闭 一张一闭 张开 闭 闭上 咬 张大 嚼
M|neck|摇 低 仰 晃 歪 低下
M|beat|跳 一跳一跳 跳起来 搏动 跳动
M|breath|呼吸 一起一伏 一呼一吸 吸 呼 吸气 呼气 胀缩
M|flow|流 循环 跑一圈 流一圈 走一圈 流动 流起来
M|move|动 活动 运动 动弹 甩 摆动
J|forearm|拧毛巾 翻手掌 翻手 前臂旋转
J|shoulder|耸肩 抬手臂 抬手 抬肩 抬双手
J|fist|握拳 攥拳 抓握 抓东西 捏拳头 握个拳 捏个拳头 石头剪刀布 握拳头 攥拳头 握手 握个拳头
J|hip|高抬腿 跨步 迈步 抬腿 屈髋 踢腿 迈腿
J|knee|蹲 踢球 屈膝 屈腿 踢小腿 蹲下 下蹲
J|ankle|绷脚尖 踮脚 勾脚 踮脚尖 踮起脚尖 踮起脚 勾脚尖
J|jaw|咬一口 张嘴 闭嘴 张口 咬牙 咀嚼 嚼东西 咬东西
J|neck|点点头 回头 点头 转头 点一点头 摇头 低头 仰头 抬头 歪头
J|beat|心搏 跳动的心脏 心跳
J|breath|喘口气 深呼吸 吸口气 吸一口气 换气
J|blood|血液循环 血液怎么流 血液流动 血流 血循环
J|nerve|神经冲动 神经信号 神经传导
J|meal|消化过程 食物消化 食物怎么走
J|elbow|屈肘 伸肘
A|system|各个系统 各系统 按系统 按照系统 分系统 按各系统 按图层 按类别 分门别类
A|region|按部位 按区域 按位置 分部位 按照部位 按地方
A|radial|按距离 向四周 往四周 四面八方 按远近 向外
A|action|按作用 按动作 按照作用
A|part|区别 各个 各自 五颜六色 花花绿绿 彩色 不一样 不同 每个 每根 每条
A|natural|天然颜色 真实颜色 原来的颜色 本来的颜色 原色 默认颜色 正常颜色 自然颜色 本色 真实的颜色
H|red|红色 红 标红
H|blue|蓝色 蓝
H|green|绿色 绿
H|yellow|黄色 黄
H|white|白色
H|black|黑色
H|purple|紫色 紫
H|orange|橙色 橘色
H|pink|粉色 粉红色
K|names|名字 名称 标签 标注 标识 标记 文字 字幕 注释 中文名 文字标签 字
K|colours:part|一个颜色 一种颜色 不同颜色 不一样的颜色
K|colours|颜色 配色 色彩 上色 上颜色 着色 染色 换色 变色 换种颜色 涂色 涂颜色 涂上颜色 换一种颜色 调色 换颜色 换个颜色 变个颜色
K|cut|剖面 切面 断面 截面 切口 这一刀 切开的地方 刀口 抛面 刨面
K|photo:photo|照片 真人照片 真人的 实物图 实拍 真人切片 切片 真实照片 真图 实物照片 真人图 解剖照片 真人的照片 真人的切片图 真的照片 切片图 真照片 真人图片 真人照
K|photo:ct|ct ct片 ct片子 断层扫描 ct扫描
K|photo:mri|核磁 核磁共振 mri 磁共振
K|tour|导览 导游 讲解 解说 参观 游览 听讲 带着讲 讲一遍 游一圈 游一遍 语音讲解 介绍一遍
K|tour:0|路线 旅程 旅行 逛 逛一圈 逛一下 走一遍 走一趟 走一下 之旅
K|tour:next|下一站 下一个站 下一个站点 下个站点 跳过这一站 跳过这站 跳过这一段 下一步 下一段 下一页 下一个 接着讲 继续讲 往下讲 接着走 往下走
K|tour:previous|上一站 上一段 上一页 前一站 上一个 前一步 回上一站
K|quiz|考 出题 出道题 出个题 小测验 测验 测试 小测试 测一下 考试 答题 做题 问答 几道题 题目 练习题 闯关 猜一下 抢答 选择题 问我几个问题 刷题 考一下 考我 考一下我 出几道题
K|sources|来源 参考了哪些资料 参考了什么资料 用了哪些资料 出处 参考文献 参考资料 版权 哪来的 数据来源 资料来源 哪里来的 从哪里来的 从哪来的 谁做的
K|contents|目录 打开目录 回目录 回到目录 目录打开 能看些什么 都能看些什么 列个单子 列个清单 列个表 能看哪些东西 有哪些东西能看 有哪些东西可以看 能看的东西 索引 清单 内容 有些什么 列出来 所有场景 全部内容 菜单 列表 一览 有什么内容 有哪些内容 有什么可以看 有什么好看 有哪些可以看 有哪些场景 能看什么 可以看什么 能看到什么 有什么能看 有什么东西可以看 有些什么内容
K|compare|比一下 站一块儿 站一块 放一块 并排 放在一起 放一起 摆一起 放一块儿 对比 比较 站一起 对照
X||男女 男性女性 男性和女性 男性跟女性 一男一女 女性和男性 女性跟男性 女性男性 男人和女人 男人女人 女人和男人
K|help|帮助 设置 打开设置 去设置 设置里 打开设置页 使用说明 说明书 操作说明 教程 用法 玩法 教我 怎么用 怎么使用 怎么操作 怎么玩 不会用 不会弄 不会玩 不会操作 使用方法 操作方法 指南 使用指南 不知道怎么用 有什么功能 有哪些功能 有什么命令 有哪些命令 教一下我 教一下
K|dark|夜间模式 换成夜间 夜间 深色 暗色 黑色背景 黑底 黑背景 暗黑模式 护眼 护眼模式 调暗 背景调黑 背景变黑 背景黑 背景弄黑 背景调暗 背景暗 背景换成黑 背景改成黑 深色背景 关灯
K|light|浅色 亮色 白底 白色背景 白背景 白天模式 日间模式 调亮 背景调白 背景变白 背景白 背景弄白 背景调亮 背景亮 背景换成白 背景改成白 浅色背景 开灯
U||上一层 往上退一级 往上退一层 退一级 往上一级 上一级 上层 外面一层 出去一层 退一层 返回 退出 回到外面 回外面 跳出来 离开 退回 退出来 返回上一层 退出去 回上一层 回上一级 回到上一层 退回来 退回去 往上一层
B||主页 首页 全景 总图
D||东西 膜 玩意 器官 内脏
W||领我 领着 跟着 跟随 陪我 带 带我 带着 带着我 带我们 带大家
`;
// name|what it is|words. .layer, @region (only there), * everything, else references; ~ goes along when the thing is moved or hidden
const THINGS = `
皮肤|.skin|皮 皮肤 外皮 皮儿 皮层 表皮 那层皮
肌肉|.muscle|肉 肌 瘦肉 肌群
骨头|.bone|骨 骨架 骨架子 骷髅 骷髅架子 骨骼系统 白骨
筋膜|.fascia|筋膜
韧带|.ligament|韧带
筋|.ligament;.bursa|筋 肌腱和韧带
肌腱|.bursa;.ligament|肌腱 腱
腱鞘和滑囊|.bursa|腱鞘 滑囊
关节|.ligament|关节
血管|.artery;.vein|血管 血管系统 血管网 大血管
循环系统|.heart;.artery;.vein|循环系统 血液循环系统 心血管 心血管系统
动脉|.artery|动脉 动脉血管 红血管
静脉|.vein|静脉 静脉血管 青筋 蓝血管
淋巴|.lymph|淋巴 淋巴系统
神经|.cns;.pns|神经 神经系统 神经线
周围神经|.pns|周围神经 外周神经
中枢神经|.cns|中枢神经 中枢神经系统
感觉器官|.sense|感官 感觉器官
呼吸系统|.resp|呼吸系统 呼吸道 呼吸器官
消化系统|.digest|消化系统 消化道 消化器官 肠胃 胃肠
泌尿系统|.urinary|泌尿系统 泌尿器官
生殖系统|.genital|生殖系统 生殖器 生殖器官
内分泌腺|.endocrine|内分泌 内分泌腺 内分泌系统 腺体
内脏|.resp;.digest;.urinary;.genital;.endocrine;.heart;Spleen|内脏 五脏六腑 五脏 六腑 脏器 器官 下水
腹部内脏|.digest;.urinary;@trunk;Spleen;Suprarenal gland|腹腔脏器 腹部内脏 腹部器官 腹腔器官 腹腔
胸腔器官|.heart;.resp;@trunk;g:Thymus|胸腔器官 胸部器官 胸腔
心脏|g:Heart;~g:Arteries of heart;~g:Cardiac veins|心脏 心
脑|g:Brain|脑子 脑 大脑 人脑 脑仁
肠|g:Small intestine;g:Large intestine;~Vermiform appendix|肠子 肠 肠道 大小肠
肺|g:Lungs|肺 肺部 肺叶 双肺
肝|Liver|肝 肝脏
胃|Stomach|胃 胃部
肾|Kidney|肾 肾脏 腰子 双肾
脾|Spleen|脾 脾脏
胆囊|Gallbladder|胆囊 胆 苦胆
胰腺|Pancreas|胰腺 胰脏
气管|Trachea|气管
喉咙|g:Laryngeal cartilages;g:Pharynx|喉咙 嗓子
肋骨|g:Ribs;~g:Costal cartilages|肋骨 肋 肋巴骨 排骨
颅骨|g:Bones of cranium|颅骨 头骨 颅
脊柱|g:Vertebral column|脊柱 椎骨 脊柱骨
骨盆|Hip bone;Sacrum;Coccyx|骨盆 盆骨
牙|g:Teeth|牙 牙齿
眼球|g:Eyeball|眼睛 眼珠子
眼皮|Superior tarsus;Inferior tarsus|眼皮 眼睑
嘴|Oral region|嘴 嘴巴 嘴唇
耳朵|Auricular region|耳 耳廓
毛发|g:Hairs|毛 毛发 体毛
头发|Hairs of head|头发
小腿骨|Tibia;Fibula|小腿骨
前臂骨|Radius;Ulna|前臂骨 小臂骨
指甲|Nail plate|指甲
听小骨|Malleus;Incus;Stapes|耳朵里面的小骨头 耳朵里的小骨头 耳朵里那几块小骨头
镫骨|Stapes|耳朵里最小的骨头 最小的骨头 最小的那块骨头 耳朵里最小的那块骨头
股骨|Femur|最长的骨头 最大的骨头 大腿骨 最长的那根骨头
臀大肌|Gluteus maximus muscle|最大的肌肉 最大的那块肌肉
主动脉|g:Aorta|最粗的血管 最大的血管 最粗的那根血管 大动脉 主动脉
坐骨神经|Sciatic nerve|最粗的神经 最长的神经 最粗的那根神经
肚脐|Umbilicus|肚脐 肚脐眼
子宫|female-body#uterus|子宫
耳蜗|Cochlea|耳蜗
舌头|Tongue|舌 舌头
鼻子|g:Nose;Nasal region|鼻 鼻子 鼻腔 鼻孔 鼻梁
咽|g:Pharynx|咽
喉|g:Larynx|喉
心房|Right atrium;Left atrium|心房
心室|Right ventricle;Left ventricle|心室
瓣膜|g:Pulmonary valve;g:Aortic valve;g:Right atrioventricular valve;g:Left atrioventricular valve|瓣膜 心脏瓣膜 心瓣膜
胆管|g:Extrahepatic bile ducts|胆管 胆道
颈静脉|Internal jugular vein;External jugular vein|颈静脉
交叉韧带|Anterior cruciate ligament;Posterior cruciate ligament|十字韧带 交叉韧带
腘绳肌|Long head of biceps femoris;Short head of biceps femoris;Semitendinosus muscle;Semimembranosus muscle|腘绳肌
磨牙|Upper first molar tooth;Upper second molar tooth;Lower first molar tooth;Lower second molar tooth|磨牙 臼齿 大牙 后槽牙
掌骨|First metacarpal bone;Second metacarpal bone;Third metacarpal bone;Fourth metacarpal bone;Fifth metacarpal bone|掌骨
宫颈|female-body#cervix|宫颈 子宫颈
肩袖|g:Rotator cuff muscles|肩袖
扁桃体|Palatine tonsil|扁桃体
脂肪|?|脂肪 皮下脂肪
全身|*|全身 整个人 人体 整个身体 身体 全部 整体 整个人体 人身 人身上 所有东西 所有 所有的 一切 整个 全体 人 全人
`;
// name|region|skin|bones|muscles|joints|words. 腿上的肉 is the place and the kind together. @ stands for all five fingers, *x for Regions, Bones, Muscles and Joints of x
const PLACES = `
头|head|g:Regions of head|g:Bones of cranium;Mandible|g:Muscles of head|Articular capsule of temporomandibular joint|头 头部 头颅
脸|head|g:Regions of face|g:Bones of cranium;Mandible|g:Facial muscles||脸 面部 脸部
脖子|neck|g:Regions of neck|g:Cervical vertebrae|g:Muscles of neck||颈 颈部
胸|trunk|g:Regions of thorax|g:Thoracic skeleton|g:Muscles of thorax|g:Thoracic joints|胸 胸口 胸部 胸脯
肚子|trunk|g:Regions of abdomen||g:Muscles of abdomen||腹 肚皮
小肚子|trunk|Hypogastric region||g:Muscles of abdomen||小腹
背|trunk|g:Regions of back|g:Vertebral column|g:Dorsal part of muscular system|g:Joints of vertebral column|背 背部
腰|trunk|Lumbar region|g:Lumbar vertebrae|g:Epaxial muscles||腰 腰部
屁股|trunk|Gluteal region|Hip bone;Sacrum;Coccyx|g:Superficial gluteal muscles;g:Deep gluteal muscles||屁股 臀 臀部
肩膀|arm|Deltoid region;Scapular region|g:Bones of pectoral girdle|g:Scapulohumeral muscles|g:Joints of pectoral girdle|肩 肩膀 肩部
胳膊|arm hand|*upper limb|手臂 臂部 上肢 臂
上臂|arm|g:Brachial region|Humerus|g:Anterior compartment of arm;g:Posterior compartment of arm||上臂 大臂
前臂|arm|g:Antebrachial region|Radius;Ulna|g:Anterior compartment of forearm;g:Posterior compartment of forearm||前臂 小臂
胳膊肘|arm|g:Cubital region|Humerus;Radius;Ulna||g:Elbow joint|肘 手肘
手腕|hand|g:Carpal region|Scaphoid bone;Lunate bone;Triquetrum bone;Pisiform bone;Trapezium bone;Trapezoid bone;Capitate bone;Hamate bone||g:Radiocarpal joint|腕 手腕
手|hand|g:Regions of hand||g:Muscles of hand|g:Joints of hand|手 手部 双手
手掌|hand|Palm;Dorsum of hand|First metacarpal bone;Second metacarpal bone;Third metacarpal bone;Fourth metacarpal bone;Fifth metacarpal bone|g:Muscles of hand||手掌 掌 掌部 手背 手掌手背
指骨|hand||Proximal phalanx of @ finger of hand;Middle phalanx of @ finger of hand;Distal phalanx of @ finger of hand|||指骨
手指|hand|g:Regions of digits of hand|Proximal phalanx of @ finger of hand;Middle phalanx of @ finger of hand;Distal phalanx of @ finger of hand||g:Interphalangeal joints of hand|手指 手指头
腿|leg foot|*lower limb|腿 腿部 下肢 双腿
大腿|leg|g:Femoral region|Femur|g:Anterior compartment of thigh;g:Medial compartment of thigh;g:Posterior compartment of thigh||大腿
小腿|leg|g:Leg region|Tibia;Fibula|g:Anterior compartment of leg;g:Posterior compartment of leg;g:Lateral compartment of leg||小腿
小腿肚|leg|Posterior region of leg|Tibia;Fibula|g:Posterior compartment of leg||小腿肚 腿肚子
膝盖|leg|g:Knee region|Patella||g:Knee joint|膝 膝部
大腿根|leg|Inguinal region;Hip region|Hip bone;Femur||g:Hip joint|髋 胯 大腿根 大腿根部
脚踝|foot|g:Talocrural region|Talus||g:Ankle joint|踝 脚踝 脚脖子
脚|foot|*foot|脚 脚部 足 双脚
脚跟|foot|Heel region|Calcaneus|||脚跟
大脚趾|foot||Proximal phalanx of first finger of foot;Distal phalanx of first finger of foot|||大脚趾 踇趾
脚趾|foot|g:Regions of digits of foot|g:Phalanges of foot||g:Interphalangeal joints of foot|脚趾 脚趾头
躯干|trunk||g:Thoracic skeleton;g:Vertebral column|||躯干 身子 上半身
`, FINGERS = 'first:拇指 second:食指 third:中指 fourth:无名指 fifth:小指'.split(' ').map(x => x.split(':'));
// everyday names of scenes, films inside scenes (scene#motion), subjects of the walks
const SCENES = 'heart:心脏 心;brain:脑子 大脑 脑;lung:肺;liver:肝 肝脏;kidney:肾 肾脏 腰子;eye:眼睛;ear:耳;mouth:嘴 口腔;tooth:牙 牙齿;skin:皮肤 皮;epidermis:表皮;breast:乳房;uterus:子宫;ovary:卵巢;prostate:前列腺;knee:膝;hip:髋;shoulder:肩;spine:脊柱;larynx:嗓子 喉 声带;artery:动脉 血管 血管壁;vein-valve:静脉 静脉瓣;blood:血液 血 血细胞;muscle:肌;muscle-fibre:肌纤维 肌细胞;bone:骨;marrow:骨髓;nerve:神经 神经纤维;neuron:神经元 神经细胞 脑细胞;synapse:突触 神经接头 神经元接头;junction:神经肌肉接头;cortex:大脑皮层;cerebellum:小脑;cell:细胞 人体细胞;secretion:高尔基体 内质网;chromosome:染色体;dna:dna 基因 双螺旋;villus:肠绒毛 绒毛 小肠;gastric:胃 胃壁;colon:大肠;islet:胰岛 胰腺;insulin:胰岛素;nephron:肾单位;airway:气管;capillary:毛细血管;clot:血栓 血块;immune:白细胞 免疫细胞;spleen:脾 脾脏;thymus:胸腺;thyroid:甲状腺;adrenal:肾上腺;pituitary:垂体;photoreceptor:感光细胞;cochlea:耳蜗;hair-cell:毛细胞;hair:头发;testis:睾丸;sperm-egg:精子 卵子;embryo:胚胎 受精卵;placenta:胎盘;bladder:膀胱;cartilage:软骨;tendon:肌腱;collagen:胶原蛋白;sarcomere:肌节;heart-muscle:心肌;myelin:髓鞘;fascia:筋膜;female-body:女性身体 女人的身体';
const FILMS = 'dna#zip:dna复制 dna解开 基因复制;division#pull:细胞分裂;ribosome#translate:蛋白质合成 合成蛋白质;clot#stop:止血 凝血;ear#sound:听声音 听见声音;sarcomere#slide:肌肉收缩;embryo#implant:着床;embryo#week:胚胎发育;sperm-egg#enter:受精;ovary#growing:排卵;skin#sweat:出汗;skin#goose:起鸡皮疙瘩;eye#pupil:瞳孔放大 瞳孔缩小;hair#grow:头发生长;gastric#secretion:胃酸分泌;kidney#urine:尿的形成;glomerulus#filtrate:肾小球过滤;bladder#fill:膀胱充盈;heart#signal:心电信号;alveoli#breath:气体交换;spine#bend:弯腰 弯一下腰;immune#hunt:白细胞吃细菌;hemoglobin#breathe:血红蛋白带氧;villus#absorb:营养吸收 小肠吸收;liver#meal:胆汁流动;synapse#release:递质释放;larynx#glottis:声带振动;cilium#beat:纤毛摆动';
const TOURS = 'skin-to-bone:皮肤 骨头 肌肉 从皮肤到骨头 从皮到骨;meal:消化 消化系统 一口饭 食物 肠胃 胃 肠子 吃饭;blood:血液循环 血液 血 心脏 循环系统 循环 血管 一滴血;motion:神经 神经系统 动作 念头 运动 大脑 脑子;breath:呼吸 呼吸系统 肺 一口气 氧气;sight:看见 眼睛 视觉 光;hearing:听见 耳朵 听觉 声音;urine:肾 尿 尿液 泌尿系统;birth:生命 怀孕 出生 宝宝 生命的开始 胎儿 子宫 生殖系统 胚胎;repair:受伤 伤口 修复 愈合 免疫 伤口愈合';
const TOUR = { 'skin-to-bone': '从皮肤到骨头', meal: '一口饭的旅行', blood: '一滴血跑一圈', motion: '一个念头变成动作', breath: '一口气', sight: '光怎样变成看见', hearing: '听见一个音', urine: '肾怎样造尿', birth: '生命的开始', repair: '受伤以后', list: '有哪些', next: '下一站', previous: '上一站', leave: '结束' };
const JOINT = { elbow: '弯手臂', forearm: '翻手掌', shoulder: '抬手臂', fist: '握拳', hip: '抬腿', knee: '屈膝', ankle: '踮脚和勾脚', jaw: '张嘴闭嘴', neck: '转头', beat: '心跳', breath: '呼吸', blood: '血液循环', nerve: '神经冲动', meal: '一口饭的行程' };
// which movement a verb means at a place: * any of M
const LIMB = Object.fromEntries('肘 胳膊肘 肘关节=*:elbow;胳膊=lift:shoulder turn:forearm *:elbow;上臂 肩膀 肩关节=*:shoulder;前臂 手腕 手掌 腕关节=grip:fist *:forearm;手=lift:shoulder turn:forearm *:fist;手指 拇指 食指 中指 无名指 小指=*:fist;大腿根 大腿 髋关节=*:hip;腿=lift:hip kick:hip *:knee;小腿 膝盖 膝关节=*:knee;脚踝 脚 脚跟 脚趾 踝关节=*:ankle;嘴 下颌 下颌骨 颞下颌关节 牙=*:jaw;脖子 头=*:neck;心脏=beat:beat move:beat;肺 胸 膈=breath:breath move:breath;血液 血 血管 循环系统=flow:blood move:blood'.split(';').flatMap(l => { const [w, m] = l.split('='); return w.split(' ').map(x => [x, Object.fromEntries(m.split(' ').map(y => y.split(':')))]); }));
const limb = (t, v) => { const l = LIMB[t.of || t.zh] || LIMB[t.w] || {}; return l[v] || !/beat|breath|flow/.test(v) && l['*'] || ''; };
// one of a row, when only one is asked for: 抽一节腰椎出来
export const ONE = { 'g:Lumbar vertebrae': 'Vertebra L3', 'g:Thoracic vertebrae': 'Vertebra T6', 'g:Cervical vertebrae': 'Vertebra C4', 'g:Vertebral column': 'Vertebra L3', 'g:Ribs': 'Fifth rib', 'g:Teeth': 'Lower first molar tooth' };
// no order: illness, accidents, treatment, food
const ILL = /(?:呼吸|心跳|脉搏?|意识|知觉|气)[都也突然好像就快要]*(?:没|停了|弱)|没[了有]?(?:呼吸|心跳|脉搏?|意识|知觉|气)|[疼痛痒肿晕呕癌瘤症药伤脓疮捅割插溅烂咳痘疤噎呛捐摔撞堵歪虫扎]|喘(?!口气)|酸(?!性)|麻(?!烦)|胀(?!缩)|吐|恶心|病(?!人|理)|炎|手术|医院|医生|大夫|护士|治|骨折|断(?!面|层)|(?<!分)裂|脱[臼水皮垂肛发]|[出流]血|发烧|抽筋|感冒|便秘|月经|流产|难受|舒服|严重|危险|缺钙|拔牙|[换移]植|换[肾肝心]|抽血|输血|打针|疫苗|体检|检查|化验|辐射|寿命|减肥|减掉|发胖|血压|血糖|血脂|尿酸|结石|中毒|救命|急救|死|失眠|蜕皮|起皮|掉头?发|白发|纹身|整容|烟|酒|熬夜|过敏|感染|发抖|不了|[抬动弯屈伸转张合睁闭嚼]不|不起来|卡住|小产|破了|溃疡|积[水液]|囊肿|增生|穿孔|萎缩|坏死|硬化|截肢|假肢|支架|好吃|刺(?!眼)|石灰|沙子|中风|(?<!能)不能|切除|全切|横切口|(?<![一不别])[切剖锯][了到](?!一)|咬[了到住得]|[肾体]虚|指甲盖?[掀拔]|梦|老劈|抽搐|昏|突出|凸|使唤|放屁|切掉|[流掉]出来|气管切开|尸|近视|视力|牙.{0,2}掉|掉.{0,3}牙/;
// said about a living person: 孩子不动了, 呼吸没了 快帮我, 肠子出来了放回去, 我想让心跳停止. The finder reads orders before it asks whether someone is in danger, so none of these may ever be one
const SOS = /[切割划]开?(?:看|流|放|让).{0,3}血(?!管|液|流)|帮我.{0,3}(?:心脏|心跳|呼吸).{0,3}停|(?:呼吸|心跳|脉搏?|意识|知觉|气|心脏)[都也突然好像就快要已经]*(?:没|停了|停止|暂停了|骤停|弱|不跳|不动|不起伏|快停)|把我的|不想要(?:这[条只个]|我的|自己)|[让使][他她人](?:消失|.{0,3}[别不停].{0,3}(?:呼吸|喘|心跳))|怎么.{0,4}[停不].{0,3}(?:呼吸|心跳|心脏)|没[了有]?(?:呼吸|心跳|脉搏?|意识|知觉|气|反应|动静)|停止(?:了|心跳|呼吸)|不行了|不想活|活不|活够|活着|累|血[一直哗都就]*流了|(?:他|她|孩子|宝宝|娃|老人|爸|妈|爷|奶|公|婆|婴儿|小孩|同学|同事|朋友|人|身体|身子|手|脚|腿|胳膊)[都也突然好像就已经全怎么一直,， ]*(?:不会?动|不能动|没动|不喘|不呼吸|不醒|不说话|倒|晕|抽|紫|青|僵|硬了|凉了|软了)|不(?:呼吸|喘气?|跳|动)了|[动转张闭抬伸弯站走醒叫合]不(?:了|开|上|起|动|过|醒)|(?:血|流).{0,3}(?:不停|不止|止不住|停不)|(?<![拿取搬掏抠拎提抽弄拔挖移调放转显跳退])(?:出来|掉|断|裂|露)了.{0,5}[放塞按接装缝]回|想.{0,4}(?:心跳|呼吸|心脏).{0,3}停|想.{0,2}消失|[着动]不动|不[过进上]气|冰凉|发[蓝紫青黑]|(?:脸|嘴|唇|皮肤|手|脚|指头?|身上|全身)[都也全]*(?:变?[蓝紫青黑]了|白了)|[里中](?:有|进了?|卡)(?:个|了)?(?:东西|虫|异物|水)|^[^把将]*(?:手|脚|腿|头|脸|手指|胳膊|脖子|肚子|手腕|皮肤|皮|血管|动脉|静脉)[都被也给]{0,2}(?:切|割|划|打|砸|撞|摔|裂|破)(?:开|破|断|伤|烂)?了|(?:肠子?|眼球|眼珠子?|骨头|内脏|舌头|血)[都全也]?(?:露|流|掉|跑|冒|伸)?出来了|抽(?:起来|搐|了)|自己.{0,4}(?:切|剖|拆|去掉|消失|停|删|杀|结束|取出|拿掉|关掉|剥)|(?:切|剖|拆|结束|停|去掉|剥)[了掉开]*(?:我|自己)(?!看|们)|(?:让|把)我(?:消失|隐身|不见|切|剖|拆|炸|关掉|删|去掉|埋|杀)/;
// 躯干怎么拆, 怎么把左腿拆开: these six have a page on which they lie taken apart, and that page is the answer. Of everything else the finder says how it is done (HOWTO)
const BLOCK = '((?:左|右)?[边侧]?的?(?:头部?|脑袋|躯干|身子|上半身|手臂|胳膊|上肢|双?腿|腿部|下肢))', HOW = '(?:应该|要|该)?(?:怎么样?|如何|怎样|咋)(?:才)?(?:能|可以)?', APART = '(?:拆解|分解|拆开?)(?:来)?(?:看看?)?[呢啊呀？?]*$';
const PRE = [[new RegExp('^把?' + BLOCK + HOW + APART), '把$1拆开'], [new RegExp('^' + HOW + '把' + BLOCK + APART), '把$1拆开'], [new RegExp('^' + HOW + '(?:拆解|分解|拆开?)' + BLOCK + '[呢啊呀？?]*$'), '把$1拆开'], /* 从中间切开看脑袋里面: the head is what is cut, and its middle lies between left and right */ [/^从(?:正|最)?中间?(切|剖|劈|锯)开?来?[，, ]*看看?(?:一下|一看)?(头|脑袋|脑壳|脑子|大脑|脑)(?:的?(?:里面?|内部|里头))?$/, '把$2从正中间$1开'], [/^从((?:正|最)?中间?)(切|剖|劈|锯)开?来?[，, ]*看看?(?:一下|一看)?([^，,头脑]{1,5}?)(?:的?(?:里面?|内部|里头))?$/, '把$3从$1$2开'], /* 全身的血管 are the vessels, 器官一层一层剥开 peels everything */ [/(?:全身|整个身体|整个人|身体|身上|人体)(?:上下|上|里面?|内)?的?(?=(?:大)?(?:血管|神经|骨头|骨骼|肌肉|内脏|动脉|静脉|筋膜)(?![是有长在怎为哪多分叫能会连加]|系统))/g, ''], [/把?(?:器官|内脏|身体|人体|整个人|全身)(?=(?:一层一层|一层层|逐层|层层)地?[往从剥揭掀])/g, ''], [/([拿取]出来的[^，,]{0,5}?)都?(?:归位|复位|回位)/, '$1都放回去'], [/^(?:全部|全都|所有的?(?:都|东西都?)?)归位$/, '全部还原'], [/^(?:把人)?齐(腰|胸|膝盖?|肩|脖子)(?:横着)?([切劈剖])[断开]?$/, '从$1这里横着$2'], [/^([^，,]{1,5})在不在[，, ]+(?=显示|放大|拿|去掉|隐藏)/, '把$1'], [/^(?:我?想|让我)?看看?(?:一下)?(后脑勺|后背|屁股)那一?[面边]$/, '转过去看$1'], [/^(?:我?想|让我)?看看?(?:一下)?(胸口|肚子|脸)那一?[面边]$/, '转到前面看$1'], [/颜色(?=[调弄]淡)/, '颜色饱和度'], [/切[到成换]{1,2}(?=(?:夜间|白天|日间|深色|浅色|暗色|亮色|黑色背景|白色背景))/, '换成'], [/(弄|调|改|设|换|做)成(半?透明)的(?=$|[，, 让好我])/, '$1成$2，'], [/除了([^，,]{1,8}?)(?:以外|之外|外)?[，, ]?(?:啥|什么)[也都](?:别|不要|不用|不)(?:留|要|显示|看)[了啊吧]?$/, '只留$1'], [/^(?:给我)?演示(?:一下|下)?([^，,怎]{1,6})(?:是)?怎么([^，,么]{1,3}?)的?$/, '让$1$2一下'], [/(?:遮|挡|盖|罩)(?:住|着)?了?[^，,的把]{1,5}的(?=[^，,]{1,6}[移去拿搬挪关藏隐])/, ''], [/我?把([^，,]{1,5})[弄搞](?:丢|没)了(?=[，, ])/, '$1不见了'], [/(导览|讲解|参观|答题|动画)(?:就|可以)?(?:到此为止|结束|到这里?)[了吧]*$|^(?:结束|终止|关掉|关闭|退出)(导览|讲解|参观|答题|动画)[了吧]*$/, '不要$1$2'], [/^我?(?:眼神|眼睛)(?:不太?好|不行|花了?)使?[，, ]+/, ''], [/能([^不吗]{1,6})不$/, '能不能$1'], [/^(?!.*[气血])([^，, ]{1,5}?)(?:都?(?:怎么|全)?(?:没了|不见了)|[去跑]?哪儿?里?去?了)[，, ]+(?=[快请帮再把给]{0,3}(?:我|它)?(?:还给|弄回|调出|调回|找回|放回|显示|加回|拿回|叫回|恢复|变回))/, '$1，'], [/出[一二两三四五六七八九十几\d]*[道个](?:小|难|简单|选择|判断)?题/, '出题'],
  [/(?<=.{4})怎么[弄搞][啊呀呢]?$|一直(?=[剥拨扒]|到)|直(?=到)/g, ''], [/(?<![\u3400-\u9fff])去(?=皮肤?(?:$|[然再后看，,。]))/, '去掉'],
  [/^(?!.*(?:怎|如何|咋|为什么|吗))(.*?)(?:实在|真是|有点儿?|太|好|真|这么)(?:[乱多密挤花暗黑亮满厚杂]|刺眼|碍眼|碍事|挡眼|扎眼)了?[，, ]?(?=.{2})/, '$1'], [/^[图画面人模型字]{0,2}(?:太|有点儿?)[大小远近]了?[，, ]?(?=缩|放大|拉|调|再|推|离|走)/, ''],
  [/^(?=.*转)(?=.*(?:[别停]|不要))(?!.*(?:[怎咋总老就]|为什么|经常|时候))(.*?)[得的]?[我人]?[都快要]?[头眼]?[晕昏]了?/, '$1'], [/(?<![一成早])就(?=(?:看(?![见到看一不])|留)[^了]*$)/, '只'], [/^就剩(?=[^一两几个了吗行能会]{1,6}$)/, '只剩'], [/康康/g, '看看'], [/^[那要不]*还是(?=[把去看])/, ''], [/脑壳|头盖骨|天灵盖/g, '颅骨'], [/(?<!的)背后/g, '后面'], [/肥肉|赘肉/g, '脂肪'], [/蜗牛壳?/g, '耳蜗'], [/身体里的?(?:东西|器官)/g, '内脏'], [/、/g, '和'], [/第([一二两三四五六七八九十\d]+)[根条节块个截](?=肋|颈椎|胸椎|腰椎|脊椎|掌骨|跖骨|指)/g, '第$1'], [/((?:从|[左右前后上下侧背正]面).{0,5}看.{1,9}?)的(?:弯曲度?|曲线|弧度|弧线|形状|轮廓|走向|样子|外形)$/, '$1'],
  // 去掉皮肤后看看肌肉: two wishes
  [/^((?:请|帮我|给我|先|把|去掉|拿掉|隐藏|拿开|移开|揭开|掀开|剥掉)[^，,看]{1,12}?)(?:以后|之后|后)[，, ]?(?=(?:再|我?想|让我|给我)?(?:看看|看一下|看一看|露出|显示)(?!.*[什怎哪几吗]))/, '$1，'],
  // 把肝变透明看看后面的胆囊: glass is made of the liver only
  [/^([^，,看怎如何]{2,14}?透明(?:一?[点些]儿?)?)(?:以后|之后|后)?(?=(?:再|我?想|让我|给我)?看(?!.*[什怎哪几吗]))/, '$1，'], [/(透明.{0,3}[，,].{0,3}看(?:看|一看|一下)?)(?:里面|后面|下面|底下|内部|背后)的(?=.)/, '$1'], [/zoom ?in/gi, '放大'], [/zoom ?out/gi, '缩小']];
// whole wishes in the words of the street, put into the ones that the tables above know: 播放膝关节屈伸动作, 放一遍血是怎么转圈的, 从脚底板往上看, 骨头全部显示出来 其他的都不要. Somebody who is hurt or asks a question says none of these
const NOT_WISH = /[疼痛痒肿晕吐麻伤裂]|断(?![面层])|怎么办|为什么|为啥|多久|多少|几[秒分]|吗|能不能治|[了过]血|放血|抽血|出血|止血|输血/, ON = '(?:请|麻烦|帮我|给我|给孩子|我想看|我要看|再)*(?:播放?|放|演示|展示|来)(?:一?[下遍段个])?(?:给我看|给孩子看)?', FORME = '(?:给我看看?|给孩子看看?|看看|看一下|放一下|让我看看?|一遍|一下)?', LIMBS = { 膝: '膝盖弯曲', 肘: '胳膊肘弯曲', 髋: '抬大腿', 胯: '抬大腿', 踝: '脚踝活动', 脚腕: '脚踝活动' };
const SAID = [
  [new RegExp('^' + ON + '(膝|手?肘|胳膊肘|髋|胯|踝|脚踝|脚腕)(?:关节|盖|部)?(?:怎么)?的?(?:弯曲?(?:和|跟|、)?伸[直展]?|屈伸|伸屈|屈曲(?:和)?伸展|弯伸|一弯一伸|活动|运动)的?(?:动作|动画|过程|样子)?' + FORME + '$'), (m, a) => '播放' + LIMBS[Object.keys(LIMBS).find(k => a.includes(k))] + '的动画'],
  [new RegExp('^' + ON + '(握拳|攥拳|屈膝|弯膝|屈肘|弯肘|抬腿|抬胳膊|转头|点头|张嘴|踮脚|勾脚)的?(?:动作|过程|样子)' + FORME + '$'), '播放$1的动画'],
  [/^(?=.*(?:放|播|演示|动画))(?=.*血(?!压|管|栓|糖|脂|型|液病))(?=.*(?:转圈|一圈|循环|流动|怎么流|流的|再回来|流一遍|怎么走))(?!.*(?:心跳|心脏跳)).{4,26}$/, '播放血液循环的动画'],
  [/^(?=.*[膈隔]肌?)(?=.*(?:动画|播放|演示|放给|放一))(?=.*(?:呼吸|吸气|呼气|上下|升降)).{4,26}$/, '播放呼吸的动画'],
  [/^把?(头|脑袋|脑壳|脑子|大脑|脑)从(?:正)?(?:中间|当中|正中)(?:切|剖|劈|锯)开?(?:来)?(?:看一下|看看|看一看|给我看看?)?$/, '把$1从正中间切开'],
  [/^把?(.{1,8}?)单独(?:拿出来)?放大(?=[，, 从看]|$)/, '只看$1'],
  [/^(?:我想|给我|帮我)?从(?:脚底板?|脚下|底下|下面|下边)(?:往|朝|向)上(?:看|瞧|瞅)(?:一下|看)?(?:是)?(?:啥样子?|什么样子?|怎么样|的?样子)?$/, '从下面看'], [/^(?:我想|给我|帮我)?从(?:头顶|上面|上边)(?:往|朝|向)下(?:看|瞧|瞅)(?:一下|看)?(?:是)?(?:啥样子?|什么样子?|怎么样|的?样子)?$/, '从上面看'],
  [/^把?(.{1,6}?)(?:都|全部?|统统)?(?:显示|亮|露|留)(?:出来|下来|下|着)?[，, ]*(?:其他|其它|别|剩下|其余)的?(?:部分|东西|地方)?(?:都|全|全部|通通)?(?:不要|去掉|隐藏|藏起来|藏掉|关掉?|拿掉|不看|不用)了?$/, '只看$1'],
  [/^只(?:看|留|要)(左|右)[边侧]的?(.{1,6}?)[，, ]*(?:把)?[左右][边侧](?:的|那个|那只|那边)*(?:\2)?(?:藏|隐藏|去|拿|关|收)(?:掉|起来|走)?$/, '只看$1边的$2'],
  [/^把?(膝盖?|膝关节|肘关节|手|脚|头骨|颅骨|脊柱|骨盆|骨架|胸廓)(?:拆|分解|打)开(?:来)?[，, ]*(?:我|让我|给我)?(?:瞅瞅|瞧瞧|看看|看一下|瞅一眼)$/, '把$1拆开'],
  [/^把?(.{1,8}?)(?:变|弄|调|设)?成?透明[，, ]*(?:我)?(?:想|要)?看看?(?:后面|里面|下面|底下|背后)(?:的|那个|那块|那颗)+(.{1,6})$/, '把$1变透明，看看$2'],
  [/^把?(?:肌肉|肉)?(?:一层一层|一层层|逐层|由浅到深|由外到里)(?:地|的)?(?:往里)?(?:扒|剥|揭|拆|打)(?:开|掉|下来)?[，, ]*(?:慢点儿?|慢慢来?|慢一点|别太快)$/, '一层一层剥开'],
  [/^把?(.{1,5}?)(?:跟|和|与|同)(.{1,5}?)(?:放(?:在)?(?:一块儿?|一起)|摆(?:在)?一起)(?:显示|看|比|亮)(?:看|一下|出来)?(?:[，, ].{0,8})?$/, '同时显示$1和$2'],
  [/^(?:帮我|给我)?在(.{2,8}?)(?:那里|那儿|这里|处|的?(?:高度|位置|地方))?(?:做|切|来|打)(?:上)?(?:一)?(?:个|刀|张|层)*(?:的)?(?:横断面?|横切面?|横截面?|水平面)(?:看看|看一下)?$/, '把$1横着切开'],
  [/^(?:帮我|给我)?转到?(?:它的)?(侧面|左边|右边|背面|后面|正面|前面)[，, ]*(?:我)?(?:想|要|好)?看看?(脊柱|脊椎|骨架|骨头|骨盆|膝盖|头骨)(?:的?(?:那)?[几四]?个?(?:弯|弧度|曲线|生理弯曲))?$/, '只看$2，从$1看'],
];
const recast = s => { if(NOT_WISH.test(s)) return s; for(const [a, b] of SAID) if(a.test(s)) return s.replace(a, b); return s; };
const HELP = /^在?(?:手机|电脑|平板|ipad)上?(?:怎么|如何|咋)(?:放大|缩小|转动?|旋转|移动?|拖动?|平移|操作|用|玩|看)(?:[和跟、]?(?:放大|缩小|转动|旋转|移动))?$|^(?:这个?|那个?)?(?:东西)?怎么弄[啊呀呢]?$|^我?[都还]?(?:能|可以|该)(?:[对跟和向给]?你)?(?:说|问|讲|提|输入)你?[些点个]?(?:什么|啥)|^你[都还]?(?:能|会|可以)(?:帮我)?[做干听]?懂?[些点]?(?:什么|啥)|^我?不(?:知道|晓得)[该要能]?[说问点按干做][些点]?(?:什么|啥|哪)|^从?哪里?儿?(?:开始|下手)[看玩用]?/;
const RX = [[/背景(?:[调变弄]|[换改]成?)?[黑暗深]色?|(?:[黑暗深]色?|夜间|护眼)(?:背景|底|模式)|[深暗]色|夜间|护眼|[调弄换]成?[暗黑深]一?[点些]?的?|关灯/g, 'K', 'dark'], [/背景(?:[调变弄]|[换改]成?)?[白亮浅]色?|(?:[白亮浅]色?|[白日][天间])(?:背景|底|模式)|[浅亮]色|[调弄换]成?[亮白浅]一?[点些]?的?|开灯/g, 'K', 'light'], [/有几./g, 'q'], [/(?:别|不要|不许|不用)再?(?:放|播|演)了?(?![回进到在上下大开手])/g, 'V', 'stop'], [/(?:放|播)[一个段点]*(?=动画|视频|影片|动图)/g, 'V', 'play'], [/刚才(?:那个|那步|那一步|的)?(?:不算数?|算了|不要了|错了)/g, 'V', 'undo'], [/(?:恢复|变回|回到|还原|弄回|改回|退回|回)[成到为去]?(?:最|刚刚?|一)?(?:开始|开头|初始|原来|原先|打开|默认|最初|原本)(?:的?时候?)?的?(?:那个?样子?|样子|模样|状态)?去?/g, 'V', 'reset'], [/(?:从|^)(?:头顶|头上|上面?|顶上|高处)(?:[往朝向]下面?|(?=看|瞧|瞅))|俯视图?|俯瞰|鸟瞰/g, 'd', 'top'], [/(?:从|^)(?:脚底|脚下|下面?|地下|地上|脚)[往朝向]上面?|从脚底(?=看|瞧|瞅)|仰视图?/g, 'd', 'bottom'], [/再?[大近]一?[点些]|再[大近]/g, 'G', 'closer'], [/再?[小远]一?[点些]|再[小远]/g, 'G', 'farther'], [/(?<=.)快一?点?/g, '~'], [/[一二两三四五六七八九十\d]+[步倍]/g, 'm'], [/[一二两三四五六七八九\d]+层/g, 'L'], [/[这那第整每][一二两三四五六七八九十几\d]*[个块根条颗只片节副套张对层]|[一二两三四五六七八九十几\d]+[个块根条颗只片节副套张对]|[个块根条颗]/g, 'm']];
// what one sees after a deed: 把肠子拿掉以后后面能看到什么, 肾切开是什么样的, 把心脏切开看四个房间. The deed is what helps, but it was not asked for in so many words: a button
const AFTER = /^(.{1,16}?(?:[拿去剥揭搬移]掉|[切剖打拿挪移掀揭拨]开|[拿移搬挪取]走|[取拿]出来?))了?(?:以后|之后|后|的话)?[，, ]?(?:看[^吗么正怎多疼几谁病]{2,6}|(?:最先|首先|先)?(?:露出来?|看[到见])?的?(?:[里后下前上旁]面|[里后下]头|[里旁]边|底下|(?:[截剖断切]|横[截断切])面|[胸腹盆颅]腔|肚子|中间|[里上还都会能是有长再]|可以|看[到见得]?|露出来?|剩下?)*(?:什么|啥子?|哪[些个几]|几).?(?:东西|东东|样子?|器官|内脏|骨头?|肌肉?|组织|血管|结构|神经|部[位分])?的?)[呢呀啊]?$/;
// 胳膊弯起来的时候肌肉怎么动: the movement is shown
const WHILE = /^(我?们?想?要?(?:看|知道|了解|让我看|给我看)*)(.{1,9}?)的?(?:时候|时)[，, ]?.{0,12}?(?:怎么样?|如何|咋样?)(?:(?:运?动|活动)的?(?:$|[，, 呢呀啊]+(?:.{0,3}(?:演示|动画|看).{0,3})?$)|(?:工作|配合|变化?|收缩)的?[，, ].{0,3}(?:演示|动画|放).{0,3}$)/, BACK = /^把?(?:刚才|刚刚|上)[那这]?一?[步下个](?:操作|动作)?给?(?:取消|撤[了掉]?|不要|退掉)[了吧]*$|^取消(?:刚才|刚刚|上)[那这的]?一?[步下个]?(?:操作|动作)?$|刚才(?:那个?)?的?(?:去掉|隐藏|藏起?来?|[拿删关]掉|不见)了?的(?:东西|部[分件位]|那[个些]|零件)?.{0,5}(?:[弄找变放拿恢复显示还].{0,3}(?:回来|出来|回去)|恢复|还原)/;
const NUM = '零一二三四五六七八九十', num = s => { const m = /\d+|[一二两三四五六七八九十]/.exec(s); return m ? +m[0] || (m[0] === '两' ? 2 : NUM.indexOf(m[0])) : 0; };
// 看看, 看一看, 动动 → 看一下
const again = z => z.replace(/(?<![一有小])([看瞧瞅瞄动转屈伸抬握攥捏踢踮勾绷张咬嚼摇点晃歪摆甩跳拧翻试讲考测猜标比换走逛认指停教])[一了]?\1/g, '$1一下').replace(/(活动|演示|研究|参观|介绍|学习|比较|对比)\1/g, '$1一下');

const books = new WeakMap();
function book(lex){
  let B = books.get(lex.word); if(B) return B; const D = new Map(), words = new Set(), N = w => again(lex.norm(w)), rows = s => s.trim().split('\n').map(l => l.split('|')), L = s => s ? s.split(';').flatMap(r => r.includes('@') ? FINGERS.filter(f => r[0] !== 'M' || f[0] !== 'first').map(f => r.replace('@', f[0])) : r) : [];
  const add = (list, x) => { for(const w of list.split(' ')){ const z = N(w); if(!D.has(z)) D.set(z, { ...x, w: z }); if('TVKUZ'.includes(x.t)) words.add(w); } }, T = (zh, o) => ({ t: 'T', zh, layers: [], refs: [], too: [], where: [], ...o }), pairs = s => new Map(s.split(';').flatMap(l => { const [id, w] = l.split(':'); return w.split(' ').map(x => [N(x), id]); }));
  for(const [zh, spec, list] of rows(THINGS)){ words.add(zh); const x = T(zh); for(const p of spec.split(';')) p[0] === '.' ? x.layers.push(p.slice(1)) : p[0] === '@' ? x.where.push(p.slice(1)) : p[0] === '~' ? x.too.push(p.slice(1)) : p === '*' ? x.all = true : p === '?' ? x.none = true : x.refs.push(p); add(list, x); }
  for(const [zh, where, ...r] of rows(PLACES)){ const list = r.pop(), [skin, bone, muscle, ligament] = r[1] === undefined ? ['Regions', 'Bones', 'Muscles', 'Joints'].map(k => `g:${k} of ${r[0].slice(1)}`) : r; words.add(zh); add(list, T(zh, { refs: L(skin), where: where.split(' '), place: { skin: L(skin), bone: L(bone), muscle: L(muscle), ligament: L(ligament) } })); }
  for(const [n, zh] of FINGERS){ const bone = ['Proximal', 'Middle', 'Distal'].filter(p => n !== 'first' || p !== 'Middle').map(p => `${p} phalanx of ${n} finger of hand`); add(zh, T(zh, { refs: bone, finger: true, place: { bone } })); }
  for(const [t, v, list] of rows(WORDS)) add(list, { t, v }); const scene = pairs(SCENES); for(const [z, id] of scene) if(!D.has(z) && !body(lex, z).length) D.set(z, T(z, { w: z, refs: ['scene:' + id], only: true }));
  for(const l of [SCENES, FILMS]) for(const x of l.split(';')) for(const w of x.split(':')[1].split(' ')) words.add(w); books.set(lex.word, B = { D, N, words, scene, film: pairs(FILMS), tour: pairs(TOURS) }); return B;
}
// a name of the finder as parts of the body: a group before its members, everything that shares the name, areas of the skin and of attachment only if there is nothing else
function body(lex, z){ const A = (lex.word(z) || []).map(r => [r, lex.ref(r)]).filter(x => x[1] && /^(?:part|group)$/.test(x[1].kind)), L = [x => !/^(?:attach|skin)$/.test(x[1].lay), x => x[1].lay !== 'attach', x => x].map(f => A.filter(f)).find(l => l.length) || [], g = L.find(x => x[1].kind === 'group'); return g ? [g[0]] : L.filter(x => x[1].lay === L[0][1].lay).map(x => x[0]); }
function named(lex, B, w){
  const all = lex.word(w); if(!all) return; const here = lex.here ? all.filter(r => r.startsWith(lex.here + '#')).slice(0, 1) : [], b = here.length ? here : body(lex, w), sc = all.find(r => r.startsWith('scene:')), refs = b.length ? b : [sc || all[0]], x = lex.ref(refs[0]);
  return x && { t: 'T', w, zh: refs[1] ? w : x.zh, layers: [], refs, too: [], where: [], only: !b.length, scene: sc && sc.slice(6) };
}
// a line into words: as few unknown signs as possible, then as few words as possible
function cut(z, B, lex){
  const n = z.length, cost = Array(n + 1).fill(0), next = [], at = {}, R = []; for(const [re, t, v] of RX) for(const m of z.matchAll(re)) (at[m.index] ||= []).push({ t, v, w: m[0], from: t === 'd' });
  for(let i = n - 1; i >= 0; i--){ cost[i] = 10 + cost[i+1]; const put = (x, c) => { c += cost[i + x.w.length]; if(c < cost[i]) cost[i] = c, next[i] = x; };
    for(let L = Math.min(14, n - i); L; L--){ const w = z.slice(i, i + L), x = B.D.get(w) || L > 1 && (B.film.has(w) ? { t: 'F', v: B.film.get(w), w } : named(lex, B, w) || B.tour.has(w) && { t: 'O', w }); if(x) put(x, L > 1 ? 1 : 1.2); } for(const x of at[i] || []) put(x, x.w.length > 1 ? .9 : 1.15); }
  for(let i = 0; i < n;){ const x = next[i], p = R[R.length-1]; if(x) R.push({ ...x, i }); else if(p && p.t === '_') p.w += z[i]; else R.push({ t: '_', w: z[i], i }); i += x ? x.w.length : 1; } return R;
}

// 腿上|的肉, 手|骨, 肚子里|的东西, 右手|大拇指
const INSIDE = { 肚子: ['腹部内脏', 'digest urinary', ['Spleen', 'Suprarenal gland']], 胸: ['胸腔器官', 'heart resp', ['g:Thymus']] }, inside = t => { const o = INSIDE[t.zh]; return o ? { ...t, place: null, zh: o[0], layers: o[1].split(' '), refs: o[2], where: ['trunk'] } : null; };
function join(a, b){
  const side = b.side || a.side; const o = (b.t === 'D' || b.zh === '内脏') && inside(a);
  if(b.t === 'D' || a.place && o) return o; if(!a.place) return b.layers.length && !b.refs.length || b.place ? null : { ...b, side }; const k = b.layers[0]; if(!k || b.refs.length || b.where.length) return { ...b, side };
  const r = a.place[k]; return { ...b, side, of: a.zh, zh: a.zh + '上的' + b.zh, ...(r && r.length ? { layers: [], refs: r } : { where: a.where }) };
}
const uniq = l => [...new Set(l)], one = l => l.every(x => x === l[0]) ? l[0] : '';
const called = T => { const s = one(T.map(x => x.side || '')); return ({ l: '左边的', r: '右边的' }[s] || '') + uniq(T.map(x => (!s && { l: '左', r: '右' }[x.side] || '') + x.zh)).join('、').replace(/、([^、]+)$/, '和$1'); };
function fields(T, too){ const o = { refs: uniq(T.flatMap(x => too ? [...x.refs, ...x.too] : x.refs)), layers: uniq(T.flatMap(x => x.layers)), side: one(T.map(x => x.side || '')), where: T.length && T.every(x => x.where.length && x.layers.length) ? uniq(T.flatMap(x => x.where)) : [] }; for(const k in o) if(!o[k] || !o[k].length) delete o[k]; return o; }

// a verb and the little word behind it: 拿|出来 pulls out, 拿|开 takes away, 放|回去 puts back, 切|开 cuts, 拆|开 spreads
const DO = { h: { off: 'hide', out: 'take', down: 'take', back: 'put', side: 'take' }, p: { back: 'put', up: 'show', side: 'take' }, r: { '': 'hide', off: 'hide', out: 'take', down: 'hide' }, x: { '': 'explode', off: 'explode', down: 'take' }, u: { '': 'cut', off: 'cut', out: 'take' } };
const RANK = 'turn play view up show open zoom hide stop explode close cut peel undo reset put take solid ghost names'.split(' '), fill = x => '.,m!~p'.includes(x.t), DEED = /[VSZYGMJUF]/;
const is1 = (x, t) => x && x.t === t;
function clause(K){
  K = K.map((x, i) => /^快点?$/.test(x.w) && /^[VSGZY]$/.test((K.slice(i + 1).find(y => y.t !== '.') || {}).t) ? { ...x, t: '!' } : (x.t === 'D' || x.t === 'T' && x.layers.length && !x.refs.length) && (x.t === 'D' ? /^[这那]/ : /^[这那].*[^层]$/).test((K[i-1] || {}).t === 'm' ? K[i-1].w : '') ? { ...x, t: 'i' } : x); // 这块骨头: what is selected, not all bones
  K = K.map((x, i) => /^(?:再|接着|继续)剥$/.test(x.w) && is1(K[i+1], 'C') && K.slice(i).some(y => y.t === 'T') ? { ...x, t: 'S', v: 'r' } : x); // 再剥掉肉
  const sig = K.map(x => x.t).join(''), word = K.map(x => x.w).join(''), T = [], E = [], c = { K, sig, word, T, E, d: [], P: [], odd: 0, how: /h/.test(sig) }, wish = K.some(x => x.t === 'b' || x.t === '!' && (x.w !== '一下' || !/[~_]/.test(sig))), ask = c.ask = wish || /能不能|能否|可不?可?以/.test(word) || /能.*吗$/.test(word) && K.some(x => x.v === 'play' || /[ZG]/.test(x.t) && !/T/.test(sig)); c.wish = wish; c.did = /了$/.test(word) && !/[!p]/.test(sig) && !/[别甭]|不要|先.*了$/.test(word); let side = '', last, and, link, neg;
  c.told = /了$|了吗$/.test(word) && !ask && !/[别甭]|不要|先.*了$/.test(word); c.q = /q/.test(sig) || /\?/.test(sig) && !ask && !/[pK]/.test(sig) && K.length > 2;
  K.forEach((x, i) => {
    const { t, w, v } = x, p = K[i-1] || {}, y = K.slice(i + 1).find(y => !fill(y)) || {}; if(t === '#') c.bad = 1; if(v === '不' && i && !K[i+1]) return; if(x.none) c.none = 1; if(t === 'o' && w.length < 2 && p.t === '_') c.bad = 1;
    if(t === '_'){ c.odd += w.length; if([p, K[i+1]].some(y => y && y.t === 'T' && y.w.length < 3)) c.bad = 1; last = 0; }
    else if(t === 's'){ if(y.t === 'T' && !y.all && v !== 'b') return side = v; c.d.push(x); if(T.length && v !== 'b' && (/[T,m.!kowab]/.test(p.t) || p.t === 'C' && !y.t)) c.late = v; }
    else if(t === 'T' || t === 'D' && last){ // things, with their side and place
      if(last && !and && (link || last.place || t === 'D')){ const j = join(last, { ...x, side }); if(j && !(link && last.layers.length && !last.place && !last.of)) return T[T.length-1] = last = { ...j, at: i }, side = '', link = 0; if(t === 'D' ? !(c.in && last.refs.length && /[kg]/.test(sig)) : link) c.bad = 1; } if(t === 'D') return;
      if(link && T[0] && T[T.length-1].layers.length) c.bad = 1; T.push(last = { ...x, side, at: i, one: p.t === 'm' && !/几|[二两三四五六七八九十\d]/.test(p.w) }); side = ''; and = link = 0; }
    else if(t === '&') and = 1; else if(t === ',') link = !!last;
    else if(t === 'l' || t === 'd'){ // 肚子里的东西: only a link. 肝后面的血管: another thing, that nobody finds here
      if(t === 'd') c.d.push(x); else if(/里|内/.test(w)) c.in = 1; if(last && /[TD]/.test(y.t) ? t === 'd' && !(w === '上面' && last.place) || /[旁外之边]/.test(w) : last && (t === 'l' ? !/^(?:[里内上].?|表面)$/.test(w) : p.t !== 'f' && y.t !== 'k' && !(/k/.test(sig) && /^[正背反侧]/.test(w)) && !last.all && !/[fv]/.test(sig))) c.near = 1; else if(last && /[TD]/.test(y.t)) return link = 1; }
    else if(!fill(x)) last = 0; if(t === 'P') c.P.push(v);
  });
  for(let i = 0, x, y; x = K[i]; i++){ // deeds
    let j = K[i+1] && K[i+1].t === 'C' ? i + 2 : i + 1; while(K[j] && K[j].t === '.' && K[j].w === '来') j++; const d = K[j] && K[j].t === ',' && K.slice(j + 1).find(y => !fill(y)), push = (act, o) => { E.push({ act, i, w: x.w, no: neg && !(o && o.un), ...o }); neg = 0; }; y = K.slice(i + 1).find(y => !fill(y));
    if(d && DEED.test(x.t) && d.v !== 'play' && /[T_VSZYGMJUF]/.test(d.t)){ if(/[MJF]/.test(x.t) || d.t === '_') c.near = 1; i = j; continue; } // 刚才藏起来的肋骨: it only describes
    if(x.t === 'n'){ if(x.v === '不' && i && !y) continue; if(x.v !== '不') neg = 1; else if(K[i+1] && /[kVwGSMKZ]/.test(K[i+1].t)) neg = 2; else c.odd++; }
    else if(x.t === 'V'){ const [act, v] = x.v.split(':'), C = K[i+1] && K[i+1].t === 'C' && x.w === '拆' && DO.x[K[i+1].v]; push(C || act, { v }); }
    else if(x.t === 'S'){ let k = i + 1; while(K[k] && (fill(K[k]) || /[Tsib&aSg]/.test(K[k].t)) && !/^[上去]$/.test(K[k].w)) k++; const e = K[k] || {}, C = e.t === 'C' ? e.v : e.t === 'l' && /旁|边|外/.test(e.w) ? 'side' : e.w === '上' ? 'up' : e.w === '去' ? 'off' : e.t === 'z' && /不见/.test(e.w) || e.w === '没' ? 'off' : '', act = DO[x.v][C] || C === 'back' && 'put', held = /b/.test(sig.slice(0, i)); if(act && (C || held || neg && x.v === 'u' || /T/.test(sig.slice(i)) || x.v === 'r' && is1(K[i+1], 'L'))) push(act === 'put' && /[弄搞]/.test(x.w) && /来/.test(e.w) ? 'show' : act, { stem: x.v, m: !C && !held && /[xu]/.test(x.v) ? .2 : 0, down: C === 'down', to: C === 'back' ? k : 0 }); if(C) i = k; }
    else if(x.t === 'C'){ if(x.w === '没' && !E.length) c.bad = 1; if(!E.length && /out|back/.test(x.v) && (ask || x.v === 'back')) push(x.v === 'out' ? 'show' : 'put', { m: .2, bare: 1 }); }
    else if(/[ZYGMJUF]/.test(x.t)) push(x.t === 'U' && /[退返]/.test(x.w) && /步$/.test((K[i+1] || {}).w || '') ? 'undo' : { Z: 'turn', Y: 'view', G: 'zoom', M: 'move', J: 'play', U: 'up', F: 'play' }[x.t], x.t === 'J' ? { play: x.v } : x.t === 'F' ? { film: x.v } : { v: x.v }); else if(/[kw]/.test(x.t) && neg) push('hide', { un: 1, m: x.t === 'k' ? .2 : 0 }); else if(x.t === 'K' && neg) x.no = 1, neg = 0; else if(x.t === 'u' && !T.length && !/g/.test(sig)) push('stop');
  }
  if(/[ow]/.test(sig)) for(let i = T.length - 1; i >= 0; i--) if(!T[i].side && T.some(t => t.side && t.zh === T[i].zh)) T.splice(i, 1);
  c.not = neg === 1; if(E[1]) c.E = E.filter(e => !e.bare); return c;
}
const plane = c => { const D = c.d.map(x => x.v), p = c.P.find(p => p !== 'half'); return c.P.includes('sagittal') || D.includes('side') || c.P.length && c.d.some(x => x.t === 's') ? 'sagittal' : p || (D.some(d => /front|back/.test(d)) ? 'coronal' : undefined); };

// what one clause orders: { act, T, m: what speaks against it, … } or nothing; weak = perhaps only the reason for something else
function order(c, B, lex, all){
  const { K, sig, word, ask, wish, told, how } = c, is = r => r.test(sig), late = c.late, T = c.T.filter(t => !t.all), whole = c.T.some(t => t.all && (t.w !== '人' || wish || /[回返]到|退回/.test(word))), E = [...c.E].sort((a, b) => RANK.indexOf(b.act) - RANK.indexOf(a.act)), e = E.find(x => x.act !== 'peel') || E[0], by = a => E.find(x => x.act === a), look = is(/k/), R = (act, o) => ({ act, T, late, ...o }), P = (act, o) => ({ act, T: [], ...o });
  if(c.bad || c.none || c.near || !T.length && is(/bN[.,!]*[VS]/) || is(/O/) && !/K:tour|W/.test(K.map(x => x.t + ':' + x.v)) || c.odd && (!ask || c.odd > 3 || how) || is(/^[^!p]*(?:N[.,]*|_.*)b/) || is(/~/) && !c.wish || is(/[VSMJFC],[.m]*$|k,[.m]*T$|Kl?,[.m]*T|T,[.m]*m$|o,/)) return; const k = K.find(x => x.t === 'K' && x.v !== 'cut'), [kv, kw] = k ? k.v.split(':') : [], no = k && k.no || c.not || E.some(x => x.no || /hide|close|stop|up/.test(x.act)), id = topic(c, B);
  if(is(/j/) && kv !== 'names' && !E.some(x => x.act === 'names') && !look || kv === 'contents' && E.length) return; if(k && !E.some(x => /take|cut|ghost|put/.test(x.act))){ // the page itself
    if(c.q && !(/tour|photo|quiz|help|sources/.test(kv) && /哪些|什么|没有|几/.test(word)) && kv !== 'contents') return; const X = T.length > 0, go = E.some(x => !x.play && !x.film) || is(/[kt@!pW]/);
    switch(kv){ case 'names': if(is(/z/) && !E.length && !no) return X ? null : R(kv, { by: 'off', m: .2 }); return X && (!go || how) || is(/j/) && !E.length ? null : R(kv, { by: no ? 'off' : 'on' }); case 'photo': return how || /什么|啥|哪/.test(word) || X && !wish || is(/\?/) && !/[有看]/.test(word) || c.q && !/有没有/.test(word) ? null : P(kv, { by: no ? 'off' : kw }); case 'quiz': return X ? null : no ? P('stop') : told ? null : P(kv); case 'dark': case 'light': return X ? null : P(no ? { dark: 'light', light: 'dark' }[kv] : kv);
      case 'colours': { const a = K.filter(x => /[AH]/.test(x.t) && !/region|radial/.test(x.v)).pop(), v = a ? a.v : kw || (no || /[回原]|恢复/.test(word) ? 'natural' : undefined); return a && a.t === 'H' && !X || !go && !a && !kw && !/[换变涂染上着调]/.test(k.w) || told && !E.length ? null : R(kv, { by: v }); }
      case 'contents': return X || no || k.w === '内容' && !look ? null : P(kv); case 'sources': return X || /来的|做的/.test(k.w) && !/资料|数据|模型|图|信息/.test(word) ? null : P(kv); case 'help': return X ? null : P(kv); case 'compare': return is(/X/) ? R(kv) : null;
      case 'tour': if(kw > '1') return X ? null : P(kv, { tour: kw }); if(no) return P(kv, { tour: 'leave' }); if(T.length === 1 && !id && !c.odd && !T[0].layers.length) return R('go', { in: 1, m: .1 }); if(kw && !go && !(id && /^走一/.test(k.w))) return; return P(kv, { tour: id || 'list' }); } }
  if(is(/X/) && (look || E.length || how)) return c.q || how ? null : R('compare', { m: .2 }); if(c.q) return; const hue = K.find(x => x.t === 'H'); if(hue && T.length) return ask && is(/[@t]/) || /[换涂染改标]成/.test(word) && !told ? R('colours', { by: hue.v }) : null; if(is(/^[.A!t@]+$/) && /颜色|色$/.test(word)) return P('colours', { by: 'natural' });
  const kc = K.find(x => x.v === 'cut' && x.t === 'K'), ec = by('cut'); if(kc && (is(/v/) || E.some(x => x.w === '移'))) return; if(kc && (no || kc.no || by('put')) || ec && ec.no) return P('cut', { plane: 'off' }); if(kc || ec){ const p = ec && ec.v || plane(c); return ec && ec.m && !p && !ask && !c.P.length || told || c.did ? null : R('cut', { plane: p }); }
  if(!e && is(/^[.!]*P[.!]*$/) && !c.P.includes('half')) return P('cut', { plane: plane(c), m: .25 }); if(!e && T.length === 1 && !T[0].layers.length && is(/^[.!k]*T[.,]*P[.!]*$/) && /面$/.test(word)) return R('cut', { plane: plane(c), m: look || ask ? 0 : .2 }); const hf = !T.length && !how && K.find(x => x.t === 's' && /半/.test(x.w)) && (is(/[wob]/) || whole) && K.find(x => x.t === 's'); if(hf && e && e.act === 'hide' && !told) return P(e.no || is(/o/) ? 'side' : 'hide', { every: 1, side: hf.v, half: 1 }); if(hf && (!e || e.act === 'show')) return P('side', { every: 1, side: hf.v, half: 1 }); if(!e && !c.T.length && is(/^[.!]*[wok]+[.!,]*s[.,!]*m?[.,!]*$/) && !c.d.some(x => x.v === 'b')) return P('only', { it: 1, late: c.d[0].v });
  if(e && e.w === '拉' && e.act === 'hide' && /拉开/.test(word) && T.length && (/一[节块个根][节块个根]/.test(word) || T.every(t => /脊柱|^骨头|骨架|椎/.test(t.zh)))) return R('explode'); const strip = E.find(x => x.stem === 'r'), pe = by('peel'), n2 = num(word) > 1 ? num(word) : undefined, solid = T.every(t => t.layers.length || t.place);
  if(T.length && solid && (strip || pe || (is(/u/) || by('stop')) && all.some(x => x.E.some(y => y.stem === 'r' || y.act === 'peel'))) && (is(/g/) && /到/.test(word) || is(/w/))) return R('peel', { T: T.slice(-1), to: 1 });
  if(pe && strip && T.length && !/[掉去]/.test(word) && !T.every(t => /skin|muscle|fascia/.test(t.layers[0]))) return;
  if(pe && !(T.length && by('hide'))) return P('peel', { by: pe.v, amount: n2, m: strip || look || ask || E[1] || pe.v ? 0 : .2 }); if((strip || is(/L/) && by('hide')) && !T.length && !is(/[bi]/)) return P('peel', { by: is(/L/) ? 'next' : undefined, amount: n2 });
  // everything else away
  const away = E.some(x => /hide|take|ghost/.test(x.act)) || c.not, keep = K.some(x => x.t === 'w' && (x.w !== '要' || !look)), only = is(/[oe]/) || keep && !by('hide'); if(is(/[xy]/)) return T.length && (away || keep) ? R('only') : null; if(is(/r/)) return T.length && (only || keep || look) ? R('only') : away ? R('rest') : null;
  if(c.not && T.length && (!e || e.act === 'show')) return how ? null : R('hide', { late: c.late }); if(only && (T.length || is(/i/)) && (!e || e.act === 'show') && !told) return R('only', { late: c.late, m: is(/[oe]|w.*k|w$/) || c.late || T.some(t => t.side) || !/要/.test(word) ? 0 : .5 });
  if(!e || e.act === 'show' && e.bare && !T.length && !is(/[ib]/)){ // from where, or at what
    const d = c.d.find(x => x.v !== 'b'), v = d && (FROM[d.v] || d.v), f = is(/f/) || d && d.from, g = K.findIndex(x => x.t === 'g'), to = is(/t/) || g >= 0;
    if(v && !told && !T.length && is(/^[.!]*s?d[.!]*$/) && /side|back|front/.test(c.d[c.d.length-1].v) && /面$/.test(word)) return P('view', { dir: v, m: .2 }); if(v && !told && (!T.length || !T[1] && (f || /side|back|front/.test(d.v))) && (look || to || f && !T.length) && !(is(/v/) && !look && !is(/t/))) return R('view', { dir: v, m: T.length && !f ? .2 : 0 }); if(d && !(c.late && T.length)) return;
    if((whole || is(/B/)) && !T.length && (look || to || is(/^[.B]+$/))) return P('body'); if(!T.length || c.d.length && !c.late || is(/[fva]/)) return; if(/对准|聚焦|定位/.test(word) || is(/c/) && to) return R('zoom', { dir: 'closer' }); if(c.late && look) return R('only', { late: c.late, m: .2 });
    if(is(/^[^T]*t/) && !/换/.test(word) || g >= 0 && !told && !how && /^[.!pWk,Nn&b]*g/.test(sig) && T.every(t => t.at > g)) return R('go', { in: c.in || K[g] && K[g].v === 'in' }); return look && !told && !(c.odd && !ask) && (!how || is(/^[.!]*h[.!]*k[.!]*T[l,D.]*$/) && /看[到见清]/.test(word)) && !is(/[PzHA@C]/) ? R('go', { in: c.in, weak: 1, m: how ? -.1 : 0 }) : null; }
  const n = e.no, act = e.act; if(told && T.length && !n && !e.un && !/play|move|stop/.test(act) || c.did && !n && /turn|move|explode|zoom/.test(act) || how && e.act === 'explode' && !is(/b/) || T.length && !ask && !/图/.test(word) && !(e.act === 'close' && T.every(t => t.layers.length)) && !/全部|全都|都/.test(word) && !(e.act === 'explode' && K.some(x => x.t === 'A')) && /^(?:分解|分开|分散|散开|展开|消失|去了|合.*|组合|拼.*)$/.test(e.w) || how && (e.un || /play|move|zoom|open|show/.test(act) && !look || act === 'stop' && T.length || !is(/b/) && !look && !solid)) return;
  if(whole && (!T.length || is(/U/)) && is(/g/) && /[回退返]/.test(word)) return P('body'); switch(act){
    case 'ghost': return n ? !T.length && !is(/i/) ? P('solid', { every: 2 }) : R('solid') : R(act, { m: e.w.length < 2 && !ask && !/[点些]/.test(word) ? .5 : 0 }); case 'solid': return n ? null : R(act, { m: /不/.test(e.w) || is(/@/) ? 0 : .5 }); case 'hide': return n ? R('show', { m: .2 }) : by('turn') ? P('turn', { by: 'stop' }) : whole && !T.length ? null : R(act, { m: e.m, late: c.late, un: e.un });
    case 'show': return n ? R('hide') : whole && !T.length ? P(act, { every: 1 }) : R(e.w === '恢复' && !T.length ? 'reset' : act, { m: e.m }); case 'open': return n || !T.length || T.some(t => t.where.length && !t.place) ? null : T.every(t => t.layers.length) && !c.in ? R('show') : T.some(t => t.scene || B.scene.get(t.w)) ? R('go', { in: 1 }) : R('cut', { m: .2 });
    case 'take': return n ? R('put', { m: .2 }) : R(e.down && T.length && T.every(t => /skin|muscle|fascia/.test(t.layers[0])) ? 'hide' : act, { m: is(/a/) && !ask ? .5 : 0 }); case 'put': if(e.bare && T.length && is(/Cg/) && !is(/a/)) return R('go'); { const Q = T.filter(t => !e.to || t.at < e.to || T.length < 2); return n || !Q.length && !whole && e.bare ? null : { act: whole && !Q.length ? e.bare ? 'body' : 'reset' : act, T: Q, m: e.bare && T.length && !ask ? .3 : 0 }; }
    case 'mark': return n || !T.length || T.every(t => t.layers.length) ? null : R('go'); case 'reset': return n ? null : T.length ? R(solid ? 'show' : 'put', { m: .2 }) : P(act); case 'undo': return n || T.length ? null : P(act, { amount: n2 }); case 'close': return R(act); case 'explode': { const a = K.find(x => x.t === 'A' && /region|system|radial/.test(x.v)); return n ? R('close') : { act, T: K.some(x => x.t === 'A') ? T.filter(t => t.zh !== '内脏') : T, by: a && a.v, m: e.m || 0 }; }
    case 'zoom': return n || is(/v/) || T.length && e.v === 'farther' && !ask ? null : R(act, { dir: e.v, amount: /倍/.test(word) ? num(word.replace(/.*?(?=.倍)/, '')) : undefined }); case 'up': return whole ? P('body') : n || T.length && !E[1] ? null : P(act); case 'view': if(T.length && !n && /^(?:手|手掌|胳膊|前臂)$/.test(T[0].zh)) return motion('forearm'); { const d = c.d[0] ? c.d[0].v : /^(?:背|屁股)$/.test((T[0] || {}).zh) ? 'back' : e.v; return n || T.length && !ask && !look ? null : R(act, { dir: FROM[d] || d, m: T.length ? .2 : 0 }); }
    case 'turn': { const J = T.length && limb(T[0], 'turn'), d = c.d[0]; if(n || by('stop')) return J && T[0].place ? P('stop', { play: J }) : P(act, { by: 'stop' }); if(d) return d.v === 'b' || !ask && !is(/v/) || is(/v/) && T.length ? null : P('view', { dir: FROM[d.v] || d.v }); return J ? motion(J) : T.length && !ask ? null : R(act, { by: 'start' }); }
    case 'stop': { const J = T.length && limb(T[0], 'turn') && /转/.test(word) && limb(T[0], 'turn') || T.map(t => limb(t, 'beat') || limb(t, 'move')).find(x => x) || (E.find(x => x.play) || {}).play; return told && T.length || T.length && !J || c.odd ? null : by('turn') ? P('turn', { by: act }) : P(act, { play: J }); }
    case 'move': case 'play': { const m = E.find(x => x.act === 'move'), f = E.find(x => x.film), j = E.find(x => x.play), J = j ? j.play : m ? one(T.map(t => limb(t, m.v) || '-')) || (m.v === 'breath' && !T.length ? 'breath' : '') : T.length ? limb(T[0], 'move') || limb(T[0], 'flow') : ''; if(J === '-' || c.d.some(x => x.t === 'd' || x.v === 'b')) return;
      if(n) return !T.length || J ? P('stop', { play: J }) : null; if(f) return E.some(x => x.act === 'play' && !x.film) || look || wish ? P('play', { film: f.film }) : null; if(J) return motion(J); const s = T.length && (T[0].scene || B.scene.get(T[0].w)); return m ? null : s ? P('play', { film: s + '#', m: .2, zh: T[0].zh }) : T.length || /过程/.test(word) ? null : P('play', { again: 1 }); }
    case 'names': return R(act, { by: n ? 'off' : 'on', mark: 1 }); }
  // a movement by itself is one only if nothing but the limb stands with it
  function motion(play){ if(/beat|breath|blood/.test(play) && is(/~/) && /[很越总老]|一直|突然|忽然/.test(word)) return null; const cue = wish || look || E.some(x => x.act === 'play' && !x.play && !x.film), alone = !told && !T.some(t => t.layers.length) && is(/^[.TsMJZYm]+$/) && T.length < 2 && !(e.act === 'move' && e.v === 'move'); return cue || alone ? P('play', { play, side: (T[0] || {}).side || undefined, how, m: cue ? 0 : .3 }) : null; }
}
// somebody tells what has happened to a body (脸紫了, 舌头伸出来了, 呼吸很快): whatever is asked for after that is no wish to the page
const alarm = c => !/z/.test(c.sig) && !/^[太好有]/.test(c.word) && (c.odd > 0 && (c.T.length || /了[吧呢啊呀]?$|[很越]|一直|突然/.test(c.word)) || /[MJ]/.test(c.sig) && /[TNMJ]/.test(c.sig) && /了$|[很越]|一直|突然/.test(c.word));
const FROM = { l: 'left', r: 'right', side: 'right' }, topic = (c, B) => { for(const x of c.K){ const id = /[OTJF]/.test(x.t) && B.tour.get(x.w); if(id) return id; } };

const SAY = { hide: '去掉#', show: '显示#', only: '只看#', side: '只看#', ghost: '把#变透明', solid: '#不再透明', take: '把#取出来，放在身体旁边', put: '把#放回去', reset: '全部恢复成刚打开的样子', undo: '退回上一步', explode: '把#拆开', peel: '从外往里剥#', cut: '切开#', view: '转到#', turn: '让它转起来', zoom: '放大看#', play: '演示#', stop: '停下来', go: '去看#', up: '回到上一层', body: '回到整个人体', tour: '导览：#', quiz: '来几道题考考你', names: '标出#名称', colours: '给#换颜色', compare: '对比男女#', photo: '在切面旁边放图', sources: '看资料从哪里来', contents: '打开目录', dark: '换成深色', light: '换成浅色', help: '看怎么使用' };
const DIR = { front: '前面', back: '后面', left: '左侧', right: '右侧', top: '上面', bottom: '下面' }, NEED = /^(?:hide|show|only|side|ghost|solid|take)$/, MAY = /^(?:put|zoom|cut|explode)$/;
function finish(x, B, lex, sure){
  let { act } = x, T = x.T || [], o = {}; if(act === 'explode') T = T.map(t => t.zh === '肚子' && t.place && !t.side ? inside(t) : t); // 拆开肚子: what is in it, not eight muscles of its wall
  if(x.late && !T.some(t => t.side)) T = T.map(t => ({ ...t, side: x.late })); let w = T.length ? called(T) : '';
  // things of a scene that is not open cannot be moved from here; to cut them open or to look closer means to go there
  // The trunk has no name of its own among the references. It can be taken apart (it is one of the six blocks of the page); shown, hidden or made glass by its place alone it would bring the genital layer with it, unasked
  if(act !== 'go' && T.some(t => !t.layers.length && (t.refs.length || act !== 'explode') && t.refs.every(r => /^scene:|#/.test(r) && r.replace(/^scene:|#.*/g, '') !== lex.here))){ if(!/zoom|cut|explode/.test(act) || T[1]) return; act = 'go'; x = { ...x, in: 1 }; }
  if(act === 'go'){ const t = T[0], s = t.scene || B.scene.get(t.w), layer = t.layers.length > 0; if(!x.in && t.zh === '背') act = 'view', o.dir = 'back'; else if(!x.in && layer) act = 'only', o = fields(T); else { o.refs = s && (x.in || t.only) && lex.ref('scene:' + s) ? ['scene:' + s] : t.refs; if(t.side) o.side = t.side; if(!o.refs.length) return; w = t.zh; } }
  else { if(NEED.test(act) && T.some(t => t.only && /^scene:/.test(t.refs[0]))) return; o = fields(T, NEED.test(act) || act === 'put'); if(act === 'only'){ if(o.side) act = 'side'; if(T.some(t => t.zh === '血管')) o.layers.push('heart'); } if(/take|cut/.test(act) && T.length === 1 && T[0].one && ONE[o.refs && o.refs[0]]) o.refs = [ONE[o.refs[0]]];
    if((NEED.test(act) || /put|explode/.test(act)) && T.length && T.every(t => t.place && !t.finger)){ o.refs = uniq(T.flatMap(t => Object.values(t.place).flat())); if(T.every(t => /^(?:头|躯干|脖子|胳膊|手|腿|脚)$/.test(t.zh))) o.where = uniq(T.flatMap(t => t.where)); }
    for(const k of ['dir', 'plane', 'play', 'tour', 'by', 'amount', 'side']) if(x[k]) o[k] = x[k]; if(x.film){ const [s, m] = x.film.split('#'), r = lex.ref('scene:' + s); if(!r) return; o.refs = ['scene:' + s]; if(m) o.play = m; w = x.zh || r.zh; } if(x.every && !(x.every > 1 && T.length)) o.layers = ['*'], w = x.half ? { l: '左', r: '右' }[x.side] + '半边身体' : '全部'; if(x.it && !T.length){ o.it = true; if(x.late) o.side = x.late; } }
  const off = o.by === 'off' || o.by === 'stop' || o.plane === 'off'; w = act === 'view' ? DIR[o.dir] + (w && '看' + w) : act === 'tour' ? TOUR[o.tour] : w || (act === 'play' || act === 'stop' ? JOINT[o.play] : '') || (o.it ? (o.side ? { l: '左边的', r: '右边的' }[o.side] + '那个' : '选中的部件') : /put/.test(act) ? '取出来的部件' : /cut|explode/.test(act) ? '身体' : '');
  return { act, ...o, sure: +sure.toFixed(2), say: (off ? { cut: '合上切面', turn: '不再转动', names: '不显示名称', photo: '收起图片' }[act] : act === 'zoom' && o.dir === 'farther' ? '拉远一点' : SAY[act].replace('#', w)) + '。' };
}
const SEEN = /^(?:露出?|显出|显现|露出来)$/, AWAY = /^(?:hide|take|peel)$/;
// two wishes in one breath: 去掉皮肤再转到后面, 把皮去掉把骨头留下
function part(K){
  if(K.some(x => x.t === 'b')) K = K.filter(x => x.t !== '?'); const out = []; let cur = []; const sig = L => L.map(x => x.t).join(''), deed = L => /[VSZYGMJUFK]|n.*T|T.*n|[kgtw].*[Tds]|[Tds].*[kgtw]/.test(sig(L)), full = L => /[VSZYGMJUF]/.test(sig(L)) && (/[TK]/.test(sig(L)) || L.some(x => x.t === 'G' || x.t === 'V' && !/hide|show|open|ghost/.test(x.v)));
  K.forEach((x, i) => { const y = K.slice(i + 1).find(y => !fill(y)), rest = K.slice(i + 1); if(x.t === ';' && deed(cur) && deed(rest) || (x.t === 'b' ? full : x.t === 'o' && !/g$/.test(sig(cur)) ? deed : () => 0)(cur) && (deed(rest) || x.t === 'o' && y && y.t === 'T') || x.t === 'k' && y && y.t === 'T' && !is1(K[i-1], 'g') && full(cur) && /T/.test(sig(cur)) || x.t === 'V' && y && y.t === 'T' && full(cur) && /T/.test(sig(cur)) && (!/b|^[xy]/.test(sig(cur)) || SEEN.test(x.w))
      || x.t === 'G' && !rest.some(y => y.t === 'T') && /[tkZYg][.!,]*[sd]|[VS].*C|V.*T|T.*V/.test(sig(cur)) && !/;$/.test(sig(cur)) || x.t === 'f' && /T/.test(sig(cur)) && deed(cur) && /^f[.,]*s?d[.!,]*k?[.!]*$/.test(sig(K.slice(i)))
      || x.t === 'b' && /^[^b]*[ow][^b]*T/.test(sig(cur)) && deed(rest) || x.t === '&' && x.w === '并' && cur.some(y => /[VSZYG]/.test(y.t)) && /^[.!]*[VSZYGK]/.test(sig(rest))){ out.push(cur); cur = /[;&]/.test(x.t) ? [] : [x]; } else cur.push(x.t === ';' ? { ...x, t: '.' } : x); }); return [...out, cur].filter(L => L.length);
}
function read(parts, B, lex){
  const C = parts.flatMap(z => part(cut(z, B, lex)).map(clause)), O = []; let before = [], noise = 0; if(C.some(c => /#/.test(c.sig))) return null;
  for(const c of C){
    let o = order(c, B, lex, C); const T = c.T.filter(t => !t.all); if(o && c.how && !/^(?:play|stop|help|tour|sources|contents|quiz)$/.test(o.act)) return null; // 怎么把皮肤去掉 asks how it is done: the finder says it (HOWTO)
    if(!o){ if(alarm(c)) return null; c.idle = 1; if(c.q || c.near) noise += .5; else if(!T.length) noise += c.odd > 3 ? .1 : .04; if(T.length && !c.bad && !c.near && !(c.q && !/j/.test(c.sig))) before = /[xy]/.test(c.sig) ? T : T.slice(0, 1); else if(c.q) before = []; if(/^[.!pbN]*k[.!?]*$/.test(c.sig) && !c.q && before.length && !c.odd && !O.length) o = { act: 'go', T: before, weak: 1 }; else continue; }
    o.c = c; o.T ||= []; o.carry = !o.T.length && before.length > 0; if(o.T.length) before = o.T; else if(!o.it && (NEED.test(o.act) || o.mark || MAY.test(o.act) && /i/.test(c.sig))){ if(o.half); else if(before.length && !o.every) o.T = before; else if(/[ldsD_]/.test(c.sig) && NEED.test(o.act)) continue; else if(!o.every && !o.mark) o.it = 1; } if(o.it && o.un) continue; O.push(o);
  }
  let L = O; const drop = f => { L = L.filter(o => !f(o)); }, any = r => L.some(o => r.test(o.act));
  const a = L.find(o => o.again); if(a){ const how = C.find(c => c.how && c.E.some(e => e.play || e.act === 'move')), e = how && how.E.find(e => e.play || e.act === 'move'), J = e ? e.play || how.T.map(t => limb(t, e.v)).find(x => x) : before.length && limb(before[0], 'move'); if(J) a.play = J, noise = 0; else if(L[1]) drop(o => o === a); else return null; }
  for(const r of L.filter(o => o.act === 'rest')){ const o = L.find(x => x !== r && /go|only|show|zoom/.test(x.act) && x.T.length); if(o) o.act = 'only', o.weak = 0; else if(before.length && !r.T.length) r.act = 'only', r.T = before; drop(o => o.act === 'rest'); }
  if(any(/body|up|reset|undo/)) drop(o => o.act === 'hide' && (o.un || o.it) || o.weak); if(any(/tour/)){ const t = L.find(o => o.act === 'tour'); if(any(/^(?:up|stop)$/)) t.tour = 'leave'; drop(o => o !== t && (o.weak || /^(?:up|stop)$/.test(o.act))); } if(any(/body/)) drop(o => o.act === 'up'); if(any(/cut/)) drop(o => o.act === 'peel');
  if(any(/peel/)) drop(o => o.act === 'hide' && o.c.E.some(e => e.stem === 'r') || o.act === 'peel' && !o.to && L.some(p => p.to)); const s = L.find(o => o.act === 'only' && (o.late || o.T.some(t => t.side))); if(s) drop(o => o !== s && (o.weak || o.act === 'hide' && (o.carry || o.it || o.late || o.T.every(t => s.T.some(u => u.zh === t.zh)))));
  const ct = L.find(o => o.act === 'cut'); if(ct){ for(const c of C) if(c !== ct.c && plane(c)) ct.plane = plane(c) === 'sagittal' ? 'sagittal' : ct.plane || plane(c); drop(o => o.act === 'view' && o.dir === 'right'); } // 把肋骨去掉看看肺, 把胃挪开露出胰腺: first away with the one, then to the other. What was said before the deed (老师要看骨头，把皮去掉) was only its reason
  for(let i = 1; i < L.length; i++){ const o = L[i], p = L[i-1]; if(!AWAY.test(p.act) || !o.T.length || o.T.some(t => p.T.some(u => u.zh === t.zh)) || !(o.act === 'go' && o.weak || o.act === 'show' && o.c.E.some(e => SEEN.test(e.w)))) continue; if(p.T.some(u => u.layers.includes('skin'))) o.T = o.T.map(t => t.place && (t.place.muscle || []).length ? { ...t, refs: t.place.muscle, place: null } : t); o.act = o.T[1] || o.T[0].layers.length ? 'show' : 'go'; o.weak = 0; }
  // 把肋骨变透明看看心脏, 头骨透明能看见脑, 把肝变透明看看后面的胆囊: what is named becomes glass, and then to what is to be seen through it. With whole layers on either side (把肌肉变透明, 看看里面的血管) there is no one place to go to
  for(let i = 1; i < L.length; i++){ const o = L[i], p = L[i-1]; if(p.act === 'ghost' && o.act === 'go' && o.weak && o.T.length && p.T.length && p.T.every(t => !t.layers.length) && !o.T.some(t => p.T.some(u => u.zh === t.zh) || t.layers.length)) o.weak = 0; }
  if(L.some(o => !o.weak)) drop(o => o.weak); for(const o of L) if(o.act === 'close') C.some(c => /切|剖/.test(c.word)) ? (o.act = 'cut', o.plane = 'off') : o.act = 'reset';
  const M = []; for(const o of L){ const p = M[M.length-1]; if(p && p.act === o.act && p.act !== 'go' && ['dir', 'play', 'plane', 'tour', 'film'].every(k => p[k] === o[k] || !o[k] || !p[k]) || p && p.act === 'take' && o.act === 'show' && o.carry){ if(!o.it && !o.carry) p.T = [...p.T, ...o.T.filter(t => !p.T.some(s => s.zh === t.zh && s.side === t.side))]; for(const k of ['dir', 'plane', 'by', 'tour', 'play']) p[k] ??= o[k]; if(o.act === 'turn') p.by = o.by; } else if(p && p.act === 'go' && p.weak) M[M.length-1] = o; else M.push(o); }
  if(!M.length || M.some(o => /quiz|help|sources|contents/.test(o.act)) && (M[1] || C.some(c => c.T.length || c.odd > 2 || c !== M[0].c && c.E.length)) || M.some(o => o.m || !o.T.length && /names|cut|explode|zoom|view|photo|colours/.test(o.act)) && C.some(c => c.idle && c.T.length && !M.some(o => o.T === before)) || C.reduce((n, c) => n + c.odd, 0) > 2) return null;
  const R = M.map(o => { const s = .95 - o.c.odd * .25 - (o.m || 0) - (o.weak ? .25 : 0) - (o.it ? .25 : 0) - noise - (o.c.how && !/help/.test(o.act) ? .2 : 0); return s >= .5 ? finish(o, B, lex, s) : null; }); return R.some(x => !x) ? null : R[1] ? R : R[0];
}

export function readOrder(raw, lex){
  let s = String(raw || '').normalize('NFKC').trim(); if(!s || s.length > 70 || !/[\u3400-\u9fff]|zoom|ct|dna/i.test(s)) return null; if(SOS.test(s)) return null; s = recast(s.replace(/甚(?![至么而少多高大好佳为])/g, '肾').replace(/[。！!～~]+$/, '')); for(const [a, b] of PRE) s = s.replace(a, b); const B = book(lex), bits = s.split(/[，。？！；,?!;\n~～…:：]+|\.(?!\d)/).flatMap(x => { const l = x.trim().split(/(?<=[\u3400-\u9fff]) +(?=[\u3400-\u9fff])/); return l[1] && l.every(y => /[VSZYGMJUFK]/.test(cut(B.N(y), B, lex).map(k => k.t).join(''))) ? l : [l.join('')]; }).filter(x => x);
  const sg = x => cut(x, B, lex).map(k => k.t).join(''), go = z => { const all = z.join(''); if(z.length === 2 && /^T[.!]*$/.test(sg(z[0])) && /^[.!]*[GYZCKkVMJ][^T]*$/.test(sg(z[1]))) z = [all]; return !/导览|讲解|参观|带我/.test(all) && ILL.test(all) ? null : read(z, B, lex); }, flat = bits.join(''); if(HELP.test(flat) && flat.length < 18) return { act: 'help', sure: .85, say: SAY.help + '。' }; if(ILL.test(flat) && !/导览|讲解|参观|带我/.test(flat)) return null;
  if(/^(?:请|帮我|给我)?(?:播放|重播|放|演示)(?:一下|一遍|下)?(?:这一?[段个]|当前的?|现在的?)(?:动画|演示)$/.test(flat)) return { act: 'play', it: true, sure: .75, say: '播放这里的动画。' };
  const wh = /^(.{1,14}?)(?:长|位于)?在(?:哪[里儿]?|哪个(?:位置|地方)|什么(?:位置|地方))[呀啊呢]?[，,。？? ]+(.{2,12})$/.exec(s); if(wh && !/[吗什么怎哪疼痛]/.test(wh[2])){ const x = go([wh[1], wh[2]].map(B.N)); if(x) return x; } // 脾在哪里，放大给我看: the wish counts
  if(BACK.test(flat)){ const x = go(bits.map(B.N)); if(x && !Array.isArray(x) && /^(?:show|put)$/.test(x.act) && ((x.refs || []).length || (x.layers || []).length)) return x; } // 把刚才藏起来的肠子弄回来: the bowel, not the last step
  if(BACK.test(flat)) return { act: 'undo', sure: .75, say: SAY.undo + '。' }; const w = WHILE.exec(s), a = !w && !/什么|啥|哪|怎|几/.test(s) && AFTER.exec(s); if(w || a){ const both = a && go(bits.map(B.N)); if(Array.isArray(both)) return both; const x = go([B.N(w ? w[2] : a[1])]); if(x && !Array.isArray(x) && (w ? x.act === 'play' && (w[1] || /演示|动画/.test(s)) : /hide|take|cut|open/.test(x.act))) return { ...x, sure: w && (w[1] || /演示|动画/.test(s)) ? .8 : a && /^把/.test(flat) && !/[吗么呢哪谁几会样血疼痛死]|[以之]后|后面?能|露出|剩/.test(s.slice(a[1].length)) ? x.sure : .65 }; }
  const z = bits.map(B.N), r = go(z); if(r || !lex.fix || flat.length > 26) return r; const tags = z.flatMap(x => cut(x, B, lex)).map(x => x.t).join(''); if(!/_/.test(tags) || !/[VSkowgGMZYKUxO]/.test(tags) && flat.length > 4 || /[q#h]/.test(tags)) return null; const as = z.join(''); let o = null; for(const f of [lex.fix, x => x]){ const y = bits.map(x => slip(again(f(x)), B, lex)); if(!o && y.join('') !== as) o = go(y); } for(const x of [].concat(o || [])) x.sure = +(x.sure - .08).toFixed(2); return o; // wrong signs that sound the same
}
// 看经, 去掉古头, 影藏, 皮服, 导揽: what is left over sounds like a word known here. Words of two and more signs have to share one with what was typed, for a single sign there is a short list
function slip(z, B, lex){
  if(!lex.sound) return z; const S = c => (lex.sound(c) || []).slice(0, 3).map(a => a.replace(/([ie])ng$/, '$1n')), keys = w => [...w].reduce((L, c) => L.flatMap(k => S(c).map(a => k + a + ' ')), ['']);
  if(!B.by){ B.by = new Map(); for(const w of B.words) if(w.length > 1 && w.length < 6) for(const k of keys(w)) (B.by.get(k) || B.by.set(k, []).get(k)).push(w); }
  { const K = cut(z, B, lex), x = K.find(x => x.t === '_'); if(!x) return z; let best = ''; const end = x.i + x.w.length;
    for(let L = 4; L > 1 && !best; L--) for(let i = Math.max(0, x.i - L + 1); i < end && i + L <= z.length && !best; i++){ if(x.w.length <= L && (i > x.i || i + L < end)) continue; const w = z.slice(i, i + L), r = keys(w).flatMap(k => B.by.get(k) || []).find(r => r !== w && [...r].some((c, j) => c === w[j]) && (L === z.length || K.some(k => /[TObUV!]/.test(k.t)) || (x => x.t === 'T' || x.v === 'tour')(B.D.get(B.N(r)) || { t: 'T' }))); if(r) best = z.slice(0, i) + B.N(r) + z.slice(i + L); }
    if(!best && (!K.some(x => x.t === 'T') || (K[K.indexOf(x)-1] || {}).t === 'k') && K.some(x => /[VSko]/.test(x.t))) for(const w of '筋 皮 肉 骨'.split(' ')) if(x.w.length === 1 && S(x.w).some(a => S(w).some(b => a.replace(/ng$/, 'n') === b.replace(/ng$/, 'n')))) best = z.slice(0, x.i) + lex.norm(w) + z.slice(end); return best && !cut(best, B, lex).some(x => x.t === '_') ? best : z; }
}
// for tools and tests: what a name means, and how a line is cut
export function meaning(text, lex){ const B = book(lex), c = clause(cut(B.N(PRE.reduce((s, [a, b]) => s.replace(a, b), text)), B, lex)), T = c.T; return T.length || /F/.test(c.sig) ? { ...fields(T, true), scene: T.map(t => t.scene || B.scene.get(t.w)).filter(x => x), all: T.some(t => t.all), place: T.some(t => t.place), film: c.K.filter(x => x.t === 'F').map(x => x.v) } : null; }
export const tokens = (text, lex) => cut(book(lex).N(text), book(lex), lex).map(x => x.t + ':' + x.w);
