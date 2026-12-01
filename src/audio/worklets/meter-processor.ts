class MeterProcessor extends AudioWorkletProcessor {
  private peakLeft = 0;
  private peakRight = 0;
  private sumLeft = 0;
  private sumRight = 0;
  private samples = 0;
  private clipping = 0;
  private counter = 0;

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !output) return true;

    for (let channel = 0; channel < output.length; channel += 1) {
      const source = input[Math.min(channel, input.length - 1)];
      const target = output[channel];
      if (!source) continue;
      for (let i = 0; i < target.length; i += 1) {
        const value = source[i] ?? 0;
        target[i] = value;
        const absolute = Math.abs(value);
        if (channel === 0) {
          this.peakLeft = Math.max(this.peakLeft, absolute);
          this.sumLeft += value * value;
        } else {
          this.peakRight = Math.max(this.peakRight, absolute);
          this.sumRight += value * value;
        }
        if (absolute >= 0.99) this.clipping += 1;
      }
    }
    this.samples += output[0]?.length ?? 0;
    this.counter += output[0]?.length ?? 0;
    if (this.counter < 1024) return true;
    this.counter = 0;

    const rmsLeft = Math.sqrt(this.sumLeft / Math.max(1, this.samples));
    const rmsRight = Math.sqrt(this.sumRight / Math.max(1, this.samples));
    this.port.postMessage({
      type: "meter",
      peak: Math.max(this.peakLeft, this.peakRight),
      rms: Math.sqrt((rmsLeft * rmsLeft + rmsRight * rmsRight) / 2),
      lufs: 20 * Math.log10(Math.max(1e-6, Math.sqrt((rmsLeft * rmsLeft + rmsRight * rmsRight) / 2))) - 0.691,
      clipping: this.clipping,
    });
    this.peakLeft = 0;
    this.peakRight = 0;
    this.sumLeft = 0;
    this.sumRight = 0;
    this.samples = 0;
    this.clipping = 0;
    return true;
  }
}

registerProcessor("meter-processor", MeterProcessor);
