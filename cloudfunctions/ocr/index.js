/**
 * 成绩截图识别 · 云函数
 * ------------------------------------------------------------------
 * 一句请求进来（fileID），一段文字出去。
 * 识别用腾讯云 OCR 的「通用印刷体高精度版」，证书上的小字也认得准。
 *
 * 部署（微信开发者工具里 5 步）：
 *   1. 工具栏点「云开发」，开通环境，把环境 ID 填到 miniprogram/config.js 的 CLOUD_ENV
 *   2. 腾讯云控制台 → 访问管理 → API 密钥管理，拿 SecretId / SecretKey
 *   3. 腾讯云控制台 → 文字识别 OCR，开通服务（每月 1000 次免费）
 *   4. 右键本目录 → 上传并部署（云端安装依赖）
 *   5. 微信开发者工具顶部「云开发」→ 左侧「云函数」→ 点 ocr →「配置」tab → 环境变量：
 *        TENCENT_SECRET_ID  = 你的 SecretId
 *        TENCENT_SECRET_KEY = 你的 SecretKey
 *        TENCENT_REGION     = ap-guangzhou（可选）
 *      配完点「重新部署 / 部署」让环境变量生效
 *
 * 密钥只放在云函数环境变量里，不会打包进小程序，用户拿不到。
 * ------------------------------------------------------------------
 */

const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

let cachedClient = null;

function getClient() {
  if (cachedClient) return cachedClient;

  const tencentcloud = require('tencentcloud-sdk-nodejs-ocr');
  const OcrClient = tencentcloud.ocr.v20181119.Client;

  cachedClient = new OcrClient({
    credential: {
      secretId: process.env.TENCENT_SECRET_ID,
      secretKey: process.env.TENCENT_SECRET_KEY
    },
    region: process.env.TENCENT_REGION || 'ap-guangzhou',
    profile: {
      httpProfile: { endpoint: 'ocr.tencentcloudapi.com', reqTimeout: 30 }
    }
  });

  return cachedClient;
}

/** OCR 返回的是散块，按位置从上到下排回肉眼看到的顺序 */
function sortByLayout(detections) {
  return detections
    .map(function (d, i) {
      const box = d.ItemPolygon || d.Polygon || null;
      return {
        text: String(d.DetectedText || '').trim(),
        y: box ? Number(box.Y) || 0 : i * 10,
        x: box ? Number(box.X) || 0 : 0
      };
    })
    .filter(function (d) { return d.text; })
    .sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
}

exports.main = async function (event) {
  const fileID = event && event.fileID;
  if (!fileID) return { ok: false, message: '缺少 fileID' };

  if (!process.env.TENCENT_SECRET_ID || !process.env.TENCENT_SECRET_KEY) {
    return { ok: false, message: '云函数还没配置腾讯云密钥' };
  }

  try {
    const dl = await cloud.downloadFile({ fileID: fileID });
    const base64 = dl.fileContent.toString('base64');

    const res = await getClient().GeneralAccurateOCR({ ImageBase64: base64 });
    const lines = sortByLayout(res.TextDetections || []);

    return {
      ok: true,
      text: lines.map(function (d) { return d.text; }).join('\n'),
      lines: lines.length
    };
  } catch (e) {
    return {
      ok: false,
      message: (e && (e.message || e.code)) || '识别失败'
    };
  }
};
