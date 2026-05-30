# 豆包视频提取器 Mac 程序

![豆包视频提取器预览](assets/preview.jpg)

这是一个 Electron 桌面程序项目，功能和网页版一致：

- 粘贴豆包 `video-sharing` 分享链接
- 提取视频地址
- 在线预览视频
- 显示作者、尺寸、清晰度、提示词
- 复制视频地址
- 下载视频

## 开发运行

```bash
npm install
npm start
```

## 打包 Mac 应用

生成 `.app`：

```bash
npm run pack
```

生成 `.dmg` 安装包：

```bash
npm run dist
```

输出目录：

```text
release/
```

如果 macOS 提示“无法打开，因为无法验证开发者”，右键应用选择“打开”即可。
