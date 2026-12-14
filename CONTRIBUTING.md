# 参与贡献

## 准备环境

安装 Node.js 20.19 或 22.12 以上版本，然后在仓库根目录安装依赖：

```sh
npm install
```

运行 `npm run dev` 启动开发服务器，地址是 <http://localhost:5173/>。

## 运行测试

提交前运行这两个测试：

```sh
node src/pattern.test.js
node src/model.test.js
```

通过时分别打印 `pattern tests passed` 和 `model tests passed`。`npm test` 只运行第一个测试。

再运行 `npm run build`，确认构建成功。

## 提交改动

1. Fork 本仓库，从 `main` 新建一个分支。
2. 在分支上修改，然后运行上面的测试和构建。
3. 向 `main` 发起 Pull Request。在描述里写清楚改了什么、为什么改、怎样验证。

一个 Pull Request 只做一件事。

## 不要提交密钥

不要提交 API Key、`.env` 文件或其他任何密钥。测试里用假的值，例如 `sk-test`。如果不小心推送了真实的 Key，先在服务商那里作废这个 Key，再修改代码。
