# Eval Lab · 文本评测工作台

回到原文核对模型评分，单独记录审阅者的判断。

[在线复核 e06](https://andyzhang666666.github.io/llm-output-eval/?sample=e06&dimension=structure) · [作品集案例](https://andyzhang666666.github.io/cases/trust/) · [架构](#架构)

[English](README.en.md) · [复核实现](src/lib/review.ts) · 安装依赖后运行 `npm run test:core`

[翻看全部 30 份材料](https://andyzhang666666.github.io/llm-output-eval/runs/) · 同一篇日记的连贯性打了 4、1、4 分。对比三次评语，再换成一份说明书试试。仅回放已保存的结果，无需密钥。

`npm run check:history` 可离线复算换序结果，并逐条核对 30 份材料的评分和引文。

主角刚看清对方的胸牌，故事就断了。历史裁判给结构完整性打了 **2/5**。先选交付用途，点「定位到原文」找到断句。如果作者交来的是开场，这条扣分理由还成立吗？

**用同一句话核对两项不同的问题**　选「完整短篇」，将结构评语标为存疑并选择原因，再切换到「开场 / 片段」。这时复核进度从 1/5 回到 0/5。开场可以留悬念，断在半句仍需确认是否漏传。点「确认沿用这条判断」只会带入这一维的意见、归因、备注和引文位置。人工参考分和适用性另判。选择「暂不确定」也能继续。官网带入的试判需要亲自确认。

[争议与回归演练](https://andyzhang666666.github.io/llm-output-eval/bad-cases/) · [用自己的两份记录对照](https://andyzhang666666.github.io/llm-output-eval/compare/)

- 演练使用两组虚构判断。点「将对话标为存疑」，核对修好结构评语后又引入了什么问题。演练不写入本机复核。切到「我的争议」，按维度检查归因和建议，包含高分评语。
- 实际回归每侧用一份不同记录，要求原文完全一致、用途已声明且相同、`conditions.rubricId` 一致且非空。点维度看两份评语。在任一侧缺复核时保留缺项，需上下文的维度另列。不同文本仍能比较改稿，不能据此判断同文回归。对照 JSON 保存本次摘要，重新导入后按记录重算。
- 「解决」只表示之前存疑的维度在这次复核中获支持。它不证明问题消失、模型变好或有因果改善。模型和提示词等条件仍需单独核对。

[试一条有分歧的历史记录 · G18](https://andyzhang666666.github.io/llm-output-eval/?sample=e06&dimension=structure#diary-judge)。同一篇日记，剧情连贯性三次分别得到 **4、1、4**。先猜原因，再比较评语、引文和五维分数，最后选一种处理方式，下载自己的复盘。回放来自[已保存的运行](validation/results/consistency.json)，不会调用模型或改写复核记录。

如果一句话出现多次，先比对场景再选位置。用途从开场改为完整短篇时，旧的适用性说明留在原用途里。切回即可查看。Markdown 便于阅读，JSON 能在另一浏览器恢复定位和复核。

![e06 历史评测界面，结构得分和评语引用的原句同时可见](docs/screenshots/e06-quote.jpg)

[16:9 原始截图与拍摄记录](https://github.com/AndyZhang666666/AndyZhang666666/blob/4aefc9a95d9ee1e4d9be3c4e159f8d1c4612904a/docs/editorial/projects/eval.md)

## 为什么做

两位审阅者可以找到同一句话，却对扣分有不同意见。要讨论清楚，原始评语、文稿用途和各自的判断都得留下来。

## 三个取舍

1. **保留模型原分。** 直接改分会抹掉分歧。审阅者另写一条判断，下一位读者可以追问依据。
2. **默认打开留档评分。** 如果入场就调用模型，每位读者都需要密钥，看到的输出也可能不同。留档让大家复核同一条评语。
3. **观察关联具体版本与原句。** 自动把结论带入每份改稿，会让旧问题看起来仍然成立。保存新版本后，审阅者可以重新核对。

## 架构

```mermaid
flowchart LR
    A[留档评分与原文] --> B[定位引用]
    B --> C[人工复核]
    D[个人文稿与用途] --> C
    C --> E[复核记录或修改版本]
    E --> F[导出报告]
```

浏览器分别保存原分与审阅意见。个人文稿可以只有观察和版本记录。[复核逻辑](src/lib/review.ts) · [文稿用途与量表适用性](src/lib/review-context.ts) · [改稿流程](docs/TASK-LOOPS-20261111.md)

## 如何读验证结果

- **公开回放**有 6 篇文本、18 次保存输出。示例中的 2/5 来自历史评测。
- **历史裁判校验**另取 30 条样本，由作者一人标注。另有 10 对文本分别按正反顺序评测。[报告与原始结果](validation/judge-validation.md)
- **前一期量表实验**用了 40 条构造样本，其中 32 条有作者标签。两期使用不同样本，无法据此计算质量提升。[Creative Eval](https://github.com/AndyZhang666666/creative-eval)

**只看「0 对翻判」会漏掉什么？** 交换顺序后，没有一对改选另一方。但把较好的文本放在第二位时，有 4 对从选出胜者变成了不表态。[核对顺序实验](validation/judge-validation.md) · [文稿用途实现](src/lib/review-context.ts)

## 边界与下一步

引用定位只证明原句存在。它是否支持批评，还得结合文稿用途来判断。下一步值得请第二位标注者独立评分，区分量表歧义和裁判误差。改提示词或换模型后，需要在固定样本上重测。浏览器清理存储会丢失本地文稿，重要记录可先导出。

## 本地运行

使用 Node.js 20，在仓库根目录运行。

```sh
npm ci
npm run test:core
npm run dev
```

打开 `http://localhost:3000/llm-output-eval/`。历史回放和[个人文稿审阅](https://andyzhang666666.github.io/llm-output-eval/workspace/)均可免 Key 使用。[更新记录](CHANGELOG.md) · [原版完整指南](https://github.com/AndyZhang666666/llm-output-eval/blob/077f0ebd8522b7cd3d3367ea4ad1f6ba39d1a82e/README.md) · [第三方许可](public/licenses/README.md)

### 同文不同任务

在 E06 的结构评语旁选择「先退回」或「先问用途」，比较开场和完整短篇的不同处理。4 维参考值只用于单项排除的假设演示。官网传入的试玩意见也需要本人确认，才会写入复核层。导出前若有未提交的适用性说明或处理项，可以回去检查，或单独导出已确认内容。
