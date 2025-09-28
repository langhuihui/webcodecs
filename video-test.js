// WebCodecs 视频编码测试脚本

class WebCodecsVideoTester {
  constructor() {
    this.videoStream = null;
    this.videoEncoder = null;
    this.videoReader = null;
    this.canvasContext = null;
    this.testResults = [];
    this.videoDevices = [];
    this.isTestRunning = false;

    // 初始化 UI 元素
    this.initUI();

    // 初始化 canvas 上下文
    const canvas = document.getElementById('processedCanvas');
    this.canvasContext = canvas.getContext('2d');

    // 枚举媒体设备
    this.enumerateDevices();
  }

  initUI() {
    // 权限按钮
    document.getElementById('startCamera').addEventListener('click', () => this.startCamera());
    document.getElementById('stopAll').addEventListener('click', () => this.stopAll());
    document.getElementById('applyCaptureSettings').addEventListener('click', () => this.applyCaptureSettings());

    // 测试按钮
    const testButtons = document.querySelectorAll('.test-btn');
    testButtons.forEach(button => {
      button.addEventListener('click', (e) => {
        const config = e.target.getAttribute('data-config');
        this.runTest(config);
      });
    });

    // 更新状态显示
    this.updatePermissionStatus('等待用户授权...');
  }

  // 枚举媒体设备
  async enumerateDevices() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.videoDevices = devices.filter(device => device.kind === 'videoinput');

      // 填充设备选择下拉框
      const videoDeviceSelect = document.getElementById('videoDevice');

      // 清空现有选项
      videoDeviceSelect.innerHTML = '<option value="default">默认设备</option>';

      // 添加视频设备选项
      this.videoDevices.forEach((device, index) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || `摄像头 ${index + 1}`;
        videoDeviceSelect.appendChild(option);
      });
    } catch (error) {
      console.error('枚举媒体设备失败:', error);
    }
  }

  // 应用采集设置
  async applyCaptureSettings() {
    // 如果已经有媒体流在运行，先停止它们
    if (this.videoStream) {
      this.videoStream.getTracks().forEach(track => track.stop());
      this.videoStream = null;
    }

    // 重新启动媒体流以应用新设置
    await this.startCamera();

    this.updateTestResults('视频采集参数已应用', true);
  }

  updatePermissionStatus(message, isError = false) {
    const statusElement = document.getElementById('permissionStatus');
    statusElement.innerHTML = `<p>状态: ${message}</p>`;
    if (isError) {
      statusElement.className = 'error';
    } else {
      statusElement.className = 'results';
    }
  }

  updateTestResults(message, isSuccess = true) {
    const resultsElement = document.getElementById('testResults');
    const statusClass = isSuccess ? 'success' : 'failure';
    const statusText = isSuccess ? '成功' : '失败';
    resultsElement.innerHTML += `<p><span class="status ${statusClass}">[${statusText}]</span> ${message}</p>`;
    resultsElement.scrollTop = resultsElement.scrollHeight;
  }

  // 获取视频采集约束
  getVideoConstraints() {
    const width = parseInt(document.getElementById('videoWidth').value);
    const height = parseInt(document.getElementById('videoHeight').value);
    const frameRate = parseInt(document.getElementById('videoFrameRate').value);
    const deviceId = document.getElementById('videoDevice').value;

    const constraints = {
      width: { ideal: width },
      height: { ideal: height },
      frameRate: { ideal: frameRate }
    };

    if (deviceId !== 'default') {
      constraints.deviceId = { exact: deviceId };
    }

    return constraints;
  }

  // 启动摄像头
  async startCamera() {
    try {
      const constraints = this.getVideoConstraints();
      this.videoStream = await navigator.mediaDevices.getUserMedia({
        video: constraints
      });

      // 显示原始视频流
      const videoElement = document.getElementById('rawVideo');
      videoElement.srcObject = this.videoStream;

      this.updatePermissionStatus('摄像头已启动');
      this.updateTestResults(`摄像头权限获取成功，分辨率: ${constraints.width.ideal}x${constraints.height.ideal}, 帧率: ${constraints.frameRate.ideal}fps`, true);
    } catch (error) {
      console.error('无法访问摄像头:', error);
      this.updatePermissionStatus('无法访问摄像头: ' + error.message, true);
      this.updateTestResults('摄像头权限获取失败: ' + error.message, false);
    }
  }

  // 停止所有媒体流
  stopAll() {
    if (this.videoStream) {
      this.videoStream.getTracks().forEach(track => track.stop());
      this.videoStream = null;
    }

    if (this.videoEncoder) {
      this.videoEncoder.close();
      this.videoEncoder = null;
    }

    // 停止处理视频帧的循环
    this.isTestRunning = false;

    this.updatePermissionStatus('所有媒体流已停止');
    this.updateTestResults('所有媒体流已停止', true);
  }

  // 视频编码配置
  getVideoEncoderConfig(configName) {
    // 获取高级编码参数
    const avcProfile = document.getElementById('avcProfile').value;
    const bitrateMode = document.getElementById('bitrateMode').value;
    const keyFrameInterval = parseInt(document.getElementById('keyFrameInterval').value);
    const quality = document.getElementById('quality').value;

    const configs = {
      'vp8-standard': {
        codec: 'vp8',
        width: 640,
        height: 480,
        bitrate: 1_000_000,
        framerate: 30
      },
      'vp8-high': {
        codec: 'vp8',
        width: 1280,
        height: 720,
        bitrate: 2_500_000,
        framerate: 30
      },
      'vp9-standard': {
        codec: 'vp9',
        width: 640,
        height: 480,
        bitrate: 1_000_000,
        framerate: 30
      },
      'vp9-high': {
        codec: 'vp9',
        width: 1280,
        height: 720,
        bitrate: 2_500_000,
        framerate: 30
      },
      'h264-standard': {
        codec: avcProfile,
        width: 640,
        height: 480,
        bitrate: 1_000_000,
        framerate: 30,
        avc: {
          format: 'annexb',
        }
      },
      'h264-high': {
        codec: avcProfile,
        width: 1280,
        height: 720,
        bitrate: 2_500_000,
        framerate: 30,
        avc: {
          format: 'annexb',
        }
      },
      'h264-ultra': {
        codec: avcProfile,
        width: 1920,
        height: 1080,
        bitrate: 5_000_000,
        framerate: 30,
        avc: {
          format: 'annexb',
        }
      },
      'h264-4k': {
        codec: avcProfile,
        width: 3840,
        height: 2160,
        bitrate: 10_000_000,
        framerate: 30,
        avc: {
          format: 'annexb',
        }
      }
    };

    return configs[configName] || configs['vp8-standard'];
  }

  // 初始化视频编码器
  initVideoEncoder(config) {
    return new Promise((resolve, reject) => {
      try {
        // 清理之前的编码器
        if (this.videoEncoder) {
          this.videoEncoder.close();
          this.videoEncoder = null;
        }

        this.videoEncoder = new VideoEncoder({
          output: (chunk) => {
            console.log('视频编码输出:', chunk);
            this.updateTestResults(`视频编码块生成 - 时间戳: ${chunk.timestamp}, 大小: ${chunk.byteLength} 字节`, true);
          },
          error: (error) => {
            console.error('视频编码错误:', error);
            this.updateTestResults(`视频编码错误: ${error.message}`, false);
            reject(error);
          }
        });

        this.videoEncoder.configure(config);
        resolve(this.videoEncoder);
      } catch (error) {
        reject(error);
      }
    });
  }

  // 处理视频帧
  async processVideoFrames() {
    if (!this.videoStream) {
      throw new Error('没有可用的视频流');
    }

    // 创建新的处理器和读取器
    const videoTrack = this.videoStream.getVideoTracks()[0];
    const processor = new MediaStreamTrackProcessor({ track: videoTrack });
    const reader = processor.readable.getReader();

    // 获取关键帧间隔设置
    const keyFrameInterval = parseInt(document.getElementById('keyFrameInterval').value);
    let frameCount = 0;
    let isFirstFrame = true;

    try {
      this.isTestRunning = true;
      while (this.isTestRunning && this.videoStream) {
        const { value: frame, done } = await reader.read();

        if (done || !this.isTestRunning) break;

        // 对于第一帧，调整canvas大小以匹配视频帧大小
        if (isFirstFrame) {
          const canvas = document.getElementById('processedCanvas');
          canvas.width = frame.displayWidth;
          canvas.height = frame.displayHeight;
          isFirstFrame = false;
        }

        // 在 canvas 上显示处理后的视频，保持原始视频帧的宽高比
        this.canvasContext.drawImage(frame, 0, 0,
          frame.displayWidth,
          frame.displayHeight);

        // 如果有视频编码器，则编码帧
        if (this.videoEncoder && this.videoEncoder.state === 'configured') {
          // 根据关键帧间隔插入关键帧
          const insertKeyFrame = (frameCount % keyFrameInterval) === 0;
          this.videoEncoder.encode(frame, { keyFrame: insertKeyFrame });
          frameCount++;
        }

        frame.close();
      }
    } catch (error) {
      console.error('处理视频帧时出错:', error);
    } finally {
      reader.releaseLock();
      this.isTestRunning = false;
    }
  }

  // 运行测试
  async runTest(configName) {
    try {
      // 在开始新测试前清理资源
      await this.cleanupTest();

      this.updateTestResults(`开始视频测试配置: ${configName}`, true);

      // 视频测试
      await this.runVideoTest(configName);

      this.updateTestResults(`视频测试配置 ${configName} 完成`, true);
    } catch (error) {
      console.error('视频测试运行失败:', error);
      this.updateTestResults(`视频测试配置 ${configName} 失败: ${error.message}`, false);
    }
  }

  // 清理测试资源
  async cleanupTest() {
    // 停止当前测试
    this.isTestRunning = false;

    // 清理编码器
    if (this.videoEncoder) {
      this.videoEncoder.close();
      this.videoEncoder = null;
    }

    // 等待一小段时间确保资源释放
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  // 运行视频测试
  async runVideoTest(configName) {
    if (!this.videoStream) {
      await this.startCamera();
    }

    const config = this.getVideoEncoderConfig(configName);
    this.updateTestResults(`配置视频编码器: ${JSON.stringify(config)}`, true);

    await this.initVideoEncoder(config);

    // 开始处理视频帧
    this.processVideoFrames();

    this.updateTestResults(`视频编码器初始化成功，开始编码测试`, true);
  }
}

// 页面加载完成后初始化测试器
document.addEventListener('DOMContentLoaded', () => {
  // 检查浏览器是否支持 WebCodecs
  if (typeof VideoEncoder === 'undefined') {
    const statusElement = document.getElementById('permissionStatus');
    statusElement.innerHTML = '<p class="error">错误: 当前浏览器不支持 WebCodecs VideoEncoder API</p>';
    document.getElementById('testResults').innerHTML = '<p class="error">WebCodecs VideoEncoder API 不可用，请使用支持的浏览器（如 Chrome 94+）</p>';
    return;
  }

  // 初始化测试器
  window.webCodecsVideoTester = new WebCodecsVideoTester();
});