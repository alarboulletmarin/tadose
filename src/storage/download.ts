import { exportFileName } from './transfer';
import type { ExportFile } from './types';

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // révoquer tout de suite annule le téléchargement sur certains navigateurs
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadExport(file: ExportFile): void {
  downloadBlob(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }), exportFileName(new Date(file.exportedAt)));
}
