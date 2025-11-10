
export interface CertificateData {
  employeeName: string;
  certificateName: string;
  sourceFile: string;
}

export type ProcessingState = 'idle' | 'processing' | 'done' | 'error';
