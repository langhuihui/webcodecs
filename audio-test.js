// WebCodecs 音频编码测试脚本

class WebCodecsAudioTester {
  constructor() {
    this.audioStream = null;
    this.audioEncoder = null;
    this.audioReader = null;
    this.testResults = [];
    this.audioDevices = [];
    this.audioContext = null;
    this.analyser = null;
    this.animationFrameId = null;
    this.isTestRunning = false;

    // 初始化 UI 元素
    this.initUI();

    // 枚举媒体设备
    this.enumerateDevices();
  }

  initUI() {
    // 权限按钮
    document.getElementById('startMic').addEventListener('click', () => this.startMicrophone());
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
      this.audioDevices = devices.filter(device => device.kind === 'audioinput');

      // 填充设备选择下拉框
      const audioDeviceSelect = document.getElementById('audioDevice');

      // 清空现有选项
      audioDeviceSelect.innerHTML = '<option value="default">默认设备</option>';

      // 添加音频设备选项
      this.audioDevices.forEach((device, index) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || `麦克风 ${index + 1}`;
        audioDeviceSelect.appendChild(option);
      });
    } catch (error) {
      console.error('枚举媒体设备失败:', error);
    }
  }

  // 应用采集设置
  async applyCaptureSettings() {
    // 如果已经有媒体流在运行，先停止它们
    if (this.audioStream) {
      this.audioStream.getTracks().forEach(track => track.stop());
      this.audioStream = null;
    }

    // 重新启动媒体流以应用新设置
    await this.startMicrophone();

    this.updateTestResults('音频采集参数已应用', true);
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

  // 获取音频采集约束
  getAudioConstraints() {
    const sampleRate = parseInt(document.getElementById('audioSampleRate').value);
    const channelCount = parseInt(document.getElementById('audioChannelCount').value);
    const deviceId = document.getElementById('audioDevice').value;

    const constraints = {
      sampleRate: { ideal: sampleRate },
      channelCount: { ideal: channelCount }
    };

    if (deviceId !== 'default') {
      constraints.deviceId = { exact: deviceId };
    }

    return constraints;
  }

  // 启动麦克风
  async startMicrophone() {
    try {
      const constraints = this.getAudioConstraints();
      this.audioStream = await navigator.mediaDevices.getUserMedia({
        audio: constraints
      });

      this.updatePermissionStatus('麦克风已启动');
      this.updateTestResults(`麦克风权限获取成功，采样率: ${constraints.sampleRate.ideal}Hz, 声道数: ${constraints.channelCount.ideal}`, true);

      // 初始化音频可视化
      this.initAudioVisualization();
    } catch (error) {
      console.error('无法访问麦克风:', error);
      this.updatePermissionStatus('无法访问麦克风: ' + error.message, true);
      this.updateTestResults('麦克风权限获取失败: ' + error.message, false);
    }
  }

  // 初始化音频可视化
  initAudioVisualization() {
    try {
      // 如果已有动画帧，先取消
      if (this.animationFrameId) {
        cancelAnimationFrame(this.animationFrameId);
      }

      // 创建音频上下文和分析器
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;

      const source = this.audioContext.createMediaStreamSource(this.audioStream);
      source.connect(this.analyser);

      // 开始可视化
      this.visualizeAudio();
    } catch (error) {
      console.error('音频可视化初始化失败:', error);
    }
  }

  // 音频可视化
  visualizeAudio() {
    if (!this.analyser) return;

    const canvas = document.getElementById('audioVisualizer');
    const canvasCtx = canvas.getContext('2d');
    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      this.animationFrameId = requestAnimationFrame(draw);

      this.analyser.getByteFrequencyData(dataArray);

      canvasCtx.fillStyle = 'rgb(0, 0, 0)';
      canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 255 * canvas.height;

        canvasCtx.fillStyle = `rgb(${barHeight + 100}, 50, 50)`;
        canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

        x += barWidth + 1;
      }
    };

    draw();
  }

  // 停止所有媒体流
  stopAll() {
    // 停止当前测试
    this.isTestRunning = false;

    if (this.audioStream) {
      this.audioStream.getTracks().forEach(track => track.stop());
      this.audioStream = null;
    }

    if (this.audioEncoder) {
      this.audioEncoder.close();
      this.audioEncoder = null;
    }

    // 停止音频可视化
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    this.updatePermissionStatus('所有媒体流已停止');
    this.updateTestResults('所有媒体流已停止', true);
  }

  // 音频编码配置
  getAudioEncoderConfig(configName) {
    // 获取高级编码参数
    const opusApplication = document.getElementById('opusApplication').value;
    const opusSignal = document.getElementById('opusSignal').value;
    const aacProfile = document.getElementById('aacProfile').value;

    const configs = {
      'opus-standard': {
        codec: 'opus',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 128_000,
        opus: {
          application: opusApplication,
          signal: opusSignal
        }
      },
      'opus-high': {
        codec: 'opus',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 256_000,
        opus: {
          application: opusApplication,
          signal: opusSignal
        }
      },
      'aac-standard': {
        codec: 'mp4a.40.2', // AAC LC
        sampleRate: 44100,
        numberOfChannels: 2,
        bitrate: 128_000
      },
      'aac-high': {
        codec: 'mp4a.40.2', // AAC LC
        sampleRate: 44100,
        numberOfChannels: 2,
        bitrate: 256_000
      }
    };

    return configs[configName] || configs['opus-standard'];
  }

  // 初始化音频编码器
  initAudioEncoder(config) {
    return new Promise((resolve, reject) => {
      try {
        // 清理之前的编码器
        if (this.audioEncoder) {
          this.audioEncoder.close();
          this.audioEncoder = null;
        }

        this.audioEncoder = new AudioEncoder({
          output: (chunk) => {
            console.log('音频编码输出:', chunk);
            this.updateTestResults(`音频编码块生成 - 时间戳: ${chunk.timestamp}, 大小: ${chunk.byteLength} 字节`, true);
          },
          error: (error) => {
            console.error('音频编码错误:', error);
            this.updateTestResults(`音频编码错误: ${error.message}`, false);
            reject(error);
          }
        });

        this.audioEncoder.configure(config);
        resolve(this.audioEncoder);
      } catch (error) {
        reject(error);
      }
    });
  }

  // 处理音频数据
  async processAudioData() {
    if (!this.audioStream) {
      throw new Error('没有可用的音频流');
    }

    // 创建新的处理器和读取器
    const audioTrack = this.audioStream.getAudioTracks()[0];
    const processor = new MediaStreamTrackProcessor({ track: audioTrack });
    const reader = processor.readable.getReader();

    try {
      this.isTestRunning = true;
      while (this.isTestRunning && this.audioStream) {
        const { value: data, done } = await reader.read();

        if (done || !this.isTestRunning) break;

        // 如果有音频编码器，则编码音频数据
        if (this.audioEncoder && this.audioEncoder.state === 'configured') {
          this.audioEncoder.encode(data);
        }

        data.close();
      }
    } catch (error) {
      console.error('处理音频数据时出错:', error);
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

      this.updateTestResults(`开始音频测试配置: ${configName}`, true);

      // 音频测试
      await this.runAudioTest(configName);

      this.updateTestResults(`音频测试配置 ${configName} 完成`, true);
    } catch (error) {
      console.error('音频测试运行失败:', error);
      this.updateTestResults(`音频测试配置 ${configName} 失败: ${error.message}`, false);
    }
  }

  // 清理测试资源
  async cleanupTest() {
    // 停止当前测试
    this.isTestRunning = false;

    // 清理编码器
    if (this.audioEncoder) {
      this.audioEncoder.close();
      this.audioEncoder = null;
    }

    // 等待一小段时间确保资源释放
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  // 运行音频测试
  async runAudioTest(configName) {
    if (!this.audioStream) {
      await this.startMicrophone();
    }

    const config = this.getAudioEncoderConfig(configName);
    this.updateTestResults(`配置音频编码器: ${JSON.stringify(config)}`, true);

    await this.initAudioEncoder(config);

    // 开始处理音频数据
    this.processAudioData();

    this.updateTestResults(`音频编码器初始化成功，开始编码测试`, true);
  }
}

// 页面加载完成后初始化测试器
document.addEventListener('DOMContentLoaded', () => {
  // 检查浏览器是否支持 WebCodecs
  if (typeof AudioEncoder === 'undefined') {
    const statusElement = document.getElementById('permissionStatus');
    statusElement.innerHTML = '<p class="error">错误: 当前浏览器不支持 WebCodecs AudioEncoder API</p>';
    document.getElementById('testResults').innerHTML = '<p class="error">WebCodecs AudioEncoder API 不可用，请使用支持的浏览器（如 Chrome 94+）</p>';
    return;
  }

  // 初始化测试器
  window.webCodecsAudioTester = new WebCodecsAudioTester();
});