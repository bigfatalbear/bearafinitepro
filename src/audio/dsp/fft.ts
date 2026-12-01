export class FFT {
  private readonly size: number;
  private readonly cosTable: Float64Array;
  private readonly sinTable: Float64Array;
  private readonly bitReverse: Uint32Array;

  constructor(size: number) {
    if (size < 2 || (size & (size - 1)) !== 0) throw new Error("FFT exige tamanho potência de dois.");
    this.size = size;
    this.cosTable = new Float64Array(size / 2);
    this.sinTable = new Float64Array(size / 2);
    for (let i = 0; i < size / 2; i += 1) {
      this.cosTable[i] = Math.cos((-2 * Math.PI * i) / size);
      this.sinTable[i] = Math.sin((-2 * Math.PI * i) / size);
    }
    this.bitReverse = new Uint32Array(size);
    const bits = Math.log2(size);
    for (let i = 0; i < size; i += 1) {
      let reversed = 0;
      for (let bit = 0; bit < bits; bit += 1) reversed = (reversed << 1) | ((i >> bit) & 1);
      this.bitReverse[i] = reversed;
    }
  }

  get length(): number {
    return this.size;
  }

  forward(real: Float32Array, imag: Float32Array): void {
    this.transform(real, imag, false);
  }

  inverse(real: Float32Array, imag: Float32Array): void {
    this.transform(real, imag, true);
    const scale = 1 / this.size;
    for (let i = 0; i < this.size; i += 1) {
      real[i] *= scale;
      imag[i] *= scale;
    }
  }

  private transform(real: Float32Array, imag: Float32Array, invert: boolean): void {
    if (real.length !== this.size || imag.length !== this.size) throw new Error("Tamanho de buffer incompatível com FFT.");
    for (let i = 0; i < this.size; i += 1) {
      const j = this.bitReverse[i];
      if (j > i) {
        const tr = real[i]; real[i] = real[j]; real[j] = tr;
        const ti = imag[i]; imag[i] = imag[j]; imag[j] = ti;
      }
    }
    for (let len = 2; len <= this.size; len <<= 1) {
      const half = len / 2;
      const step = this.size / len;
      for (let i = 0; i < this.size; i += len) {
        for (let j = 0, table = 0; j < half; j += 1, table += step) {
          const wr = invert ? this.cosTable[table] : this.cosTable[table];
          const wi = invert ? -this.sinTable[table] : this.sinTable[table];
          const even = i + j;
          const odd = even + half;
          const tr = wr * real[odd] - wi * imag[odd];
          const ti = wr * imag[odd] + wi * real[odd];
          real[odd] = real[even] - tr;
          imag[odd] = imag[even] - ti;
          real[even] += tr;
          imag[even] += ti;
        }
      }
    }
  }
}
