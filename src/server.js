const express = require('express');
const path = require('path');
const { Readable } = require('stream');

const DOUBAO_API = 'https://www.doubao.com/creativity/share/get_video_share_info';

function createServer() {
  const web = express();

  web.use(express.json({ limit: '64kb' }));
  web.use(express.static(path.join(__dirname, '../public')));

  web.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  web.post('/api/parse', async (req, res) => {
    try {
      const shareUrl = String(req.body && req.body.url ? req.body.url : '').trim();
      const params = parseDoubaoShareUrl(shareUrl);

      const response = await fetch(DOUBAO_API, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'origin': 'https://www.doubao.com',
          'referer': shareUrl,
          'user-agent': 'Mozilla/5.0 AppleWebKit/537.36 Chrome/125 Safari/537.36',
        },
        body: JSON.stringify({
          share_id: params.shareId,
          creation_id: params.creationId,
          vid: params.videoId,
        }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload || payload.code !== 0) {
        res.status(502).json({
          message: payload && payload.msg ? payload.msg : '豆包接口暂时没有返回可用视频。',
        });
        return;
      }

      const data = payload.data || {};
      const playInfo = data.play_info || {};
      const videoUrl = playInfo.main || playInfo.backup || '';

      if (!videoUrl) {
        res.status(404).json({ message: '没有解析到视频播放地址，链接可能已过期。' });
        return;
      }

      res.json({
        video: {
          url: videoUrl,
          streamUrl: `/api/stream?url=${encodeURIComponent(videoUrl)}`,
          downloadUrl: `/api/download?url=${encodeURIComponent(videoUrl)}`,
          backupUrl: playInfo.backup || '',
          posterUrl: playInfo.poster_url || '',
          width: playInfo.width || 0,
          height: playInfo.height || 0,
          definition: playInfo.definition || '',
          nickname: data.user_info && data.user_info.nickname ? data.user_info.nickname : '',
          prompt: data.prompt || '',
        },
      });
    } catch (error) {
      const status = error.name === 'UserInputError' ? 400 : 500;
      res.status(status).json({ message: error.message || '服务器解析失败。' });
    }
  });

  web.get('/api/stream', async (req, res) => {
    proxyVideo(req, res, { disposition: 'inline' });
  });

  web.get('/api/download', async (req, res) => {
    proxyVideo(req, res, { disposition: 'attachment; filename="doubao-video.mp4"' });
  });

  web.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  });

  return new Promise((resolve, reject) => {
    const server = web.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        close: () => server.close(),
        url: `http://127.0.0.1:${address.port}`,
      });
    });

    server.on('error', reject);
  });
}

async function proxyVideo(req, res, options) {
  try {
    const videoUrl = String(req.query.url || '');
    const parsed = new URL(videoUrl);

    if (!isAllowedVideoHost(parsed.hostname)) {
      res.status(400).json({ message: '不支持下载该视频域名。' });
      return;
    }

    const response = await fetch(videoUrl, {
      headers: {
        'accept': '*/*',
        'host': parsed.host,
        'range': req.headers.range || '',
        'user-agent': 'curl/8.7.1',
      },
    });

    if (!response.ok || !response.body) {
      res.status(502).json({ message: '视频文件下载失败。' });
      return;
    }

    res.status(response.status === 206 ? 206 : 200);
    res.setHeader('content-type', response.headers.get('content-type') || 'video/mp4');
    res.setHeader('accept-ranges', response.headers.get('accept-ranges') || 'bytes');
    res.setHeader('content-disposition', options.disposition);
    copyHeader(response, res, 'content-length');
    copyHeader(response, res, 'content-range');
    res.setHeader('cache-control', 'private, max-age=300');
    Readable.fromWeb(response.body).pipe(res);
  } catch (error) {
    res.status(400).json({ message: '视频下载地址无效。' });
  }
}

function parseDoubaoShareUrl(input) {
  let parsed;
  try {
    parsed = new URL(input);
  } catch (error) {
    throw userInputError('请输入完整的豆包分享链接。');
  }

  if (!/(^|\.)doubao\.com$/.test(parsed.hostname) || parsed.pathname !== '/video-sharing') {
    throw userInputError('目前只支持 doubao.com/video-sharing 分享链接。');
  }

  const shareId = parsed.searchParams.get('share_id') || '';
  const creationId = parsed.searchParams.get('creation_id') || '';

  if (!shareId && !creationId) {
    throw userInputError('链接中缺少 share_id 或 creation_id，请确认复制的是完整分享链接。');
  }

  return {
    shareId,
    creationId,
    videoId: parsed.searchParams.get('video_id') || parsed.searchParams.get('vid') || '',
  };
}

function isAllowedVideoHost(hostname) {
  return /(^|\.)365yg\.com$/.test(hostname) || /(^|\.)douyinpic\.com$/.test(hostname);
}

function userInputError(message) {
  const error = new Error(message);
  error.name = 'UserInputError';
  return error;
}

function copyHeader(fromResponse, toResponse, name) {
  const value = fromResponse.headers.get(name);
  if (value) toResponse.setHeader(name, value);
}

module.exports = { createServer };
