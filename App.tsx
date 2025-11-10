
import React, { useState, useCallback, useMemo } from 'react';
import { CertificateData, ProcessingState } from './types';
import { fileToBase64 } from './utils/fileUtils';
import { extractCertificateInfo } from './services/geminiService';
import { generateAndDownloadExcel } from './utils/excelUtils';

// --- Helper Components (defined outside App to prevent re-creation on render) ---

const UploadIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l-3.75 3.75M12 9.75l3.75 3.75M3 17.25V21h18v-3.75m-18 0V5.625c0-1.036.84-1.875 1.875-1.875h14.25c1.035 0 1.875.84 1.875 1.875v11.625" />
  </svg>
);

const CheckIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
  </svg>
);

const Spinner: React.FC = () => (
  <div className="border-4 border-slate-200 border-t-blue-500 rounded-full w-12 h-12 animate-spin"></div>
);

interface FileUploadProps {
  onFilesSelected: (files: File[]) => void;
  disabled: boolean;
}
const FileUpload: React.FC<FileUploadProps> = ({ onFilesSelected, disabled }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    // FIX: Explicitly type `f` as `File` to resolve TypeScript error.
    const files = Array.from(e.dataTransfer.files).filter((f: File) => f.type === 'application/pdf');
    if (files.length > 0) {
      onFilesSelected(files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      // FIX: Explicitly type `f` as `File` to resolve TypeScript error.
      const files = Array.from(e.target.files).filter((f: File) => f.type === 'application/pdf');
      if (files.length > 0) {
        onFilesSelected(files);
      }
    }
  };

  const dragDropClasses = isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-white';

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-colors duration-300 ${dragDropClasses} ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <input
        type="file"
        id="file-upload"
        multiple
        accept="application/pdf"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        onChange={handleFileChange}
        disabled={disabled}
      />
      <label htmlFor="file-upload" className={`flex flex-col items-center justify-center space-y-4 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
        <UploadIcon className="w-12 h-12 text-slate-400" />
        <p className="text-slate-600 font-semibold">Drag & drop your PDF certificates here</p>
        <p className="text-sm text-slate-500">or click to browse</p>
      </label>
    </div>
  );
};

interface ResultsTableProps {
  data: CertificateData[];
  employees: string[];
  certificates: string[];
}
const ResultsTable: React.FC<ResultsTableProps> = ({ data, employees, certificates }) => {
    const dataMap = useMemo(() => {
        const map = new Map<string, Set<string>>();
        data.forEach(item => {
            if (!map.has(item.certificateName)) {
                map.set(item.certificateName, new Set());
            }
            map.get(item.certificateName)!.add(item.employeeName);
        });
        return map;
    }, [data]);

    return (
        <div className="overflow-x-auto bg-white rounded-lg shadow-md border border-slate-200">
            <table className="min-w-full text-sm text-left text-slate-500">
                <thead className="text-xs text-slate-700 uppercase bg-slate-100 sticky top-0">
                    <tr>
                        <th scope="col" className="px-6 py-3 font-semibold min-w-[250px] sticky left-0 bg-slate-100 z-10">
                            Certificate Name
                        </th>
                        {employees.map(emp => (
                            <th key={emp} scope="col" className="px-6 py-3 font-semibold min-w-[150px] text-center">
                                {emp}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {certificates.map(cert => (
                        <tr key={cert} className="bg-white border-b hover:bg-slate-50">
                            <th scope="row" className="px-6 py-4 font-medium text-slate-900 whitespace-nowrap sticky left-0 bg-white z-10 border-r">
                                {cert}
                            </th>
                            {employees.map(emp => {
                                const hasCert = dataMap.get(cert)?.has(emp) || false;
                                return (
                                    <td key={`${cert}-${emp}`} className="px-6 py-4 text-center">
                                        {hasCert && <CheckIcon className="w-6 h-6 text-green-500 mx-auto" />}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

// --- Main App Component ---

const App: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<CertificateData[]>([]);
  const [processingState, setProcessingState] = useState<ProcessingState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    setFiles(prev => [...prev, ...selectedFiles]);
  }, []);

  const processFiles = async () => {
    if (files.length === 0) return;
    setProcessingState('processing');
    setError(null);
    setResults([]);
    setProgress({ current: 0, total: files.length });

    const promises = files.map(async (file, index) => {
      try {
        const base64 = await fileToBase64(file);
        const result = await extractCertificateInfo(base64, file.name);
        setProgress(prev => ({ ...prev, current: prev.current + 1 }));
        return { status: 'fulfilled', value: result } as const;
      } catch (err) {
        console.error(`Failed to process ${file.name}:`, err);
        setProgress(prev => ({ ...prev, current: prev.current + 1 }));
        return { status: 'rejected', reason: `Failed: ${file.name}` } as const;
      }
    });

    const settledResults = await Promise.all(promises);
    
    const successfulResults = settledResults
        .filter(r => r.status === 'fulfilled')
        .map(r => (r as { status: 'fulfilled'; value: CertificateData }).value);
    
    const failedCount = settledResults.length - successfulResults.length;

    if (successfulResults.length > 0) {
      setResults(successfulResults);
      setProcessingState('done');
      if(failedCount > 0){
        setError(`${failedCount} files could not be processed. Results for successful files are shown below.`);
      }
    } else {
      setProcessingState('error');
      setError("No files could be processed. Please check the file formats or try again.");
    }
  };

  const handleReset = () => {
    setFiles([]);
    setResults([]);
    setProcessingState('idle');
    setError(null);
    setProgress({ current: 0, total: 0 });
  };
  
  const { uniqueEmployees, uniqueCertificates } = useMemo(() => {
    const employees = [...new Set(results.map(item => item.employeeName))].sort();
    const certificates = [...new Set(results.map(item => item.certificateName))].sort();
    return { uniqueEmployees: employees, uniqueCertificates: certificates };
  }, [results]);


  const renderContent = () => {
    switch (processingState) {
      case 'processing':
        return (
          <div className="text-center space-y-4">
            <Spinner />
            <h2 className="text-xl font-semibold text-slate-700">Analyzing Certificates...</h2>
            <p className="text-slate-500">{`Processing file ${progress.current} of ${progress.total}`}</p>
             <div className="w-full bg-slate-200 rounded-full h-2.5">
              <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${(progress.current / progress.total) * 100}%` }}></div>
            </div>
          </div>
        );
      case 'done':
        return (
          <div className="w-full space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Processing Complete</h2>
                    <p className="text-slate-500">Found {uniqueCertificates.length} unique certificates for {uniqueEmployees.length} employees.</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleReset} className="px-4 py-2 bg-slate-200 text-slate-800 font-semibold rounded-lg hover:bg-slate-300 transition-colors">Start Over</button>
                    <button onClick={() => generateAndDownloadExcel(results, uniqueEmployees, uniqueCertificates)} className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors">Download Excel</button>
                </div>
            </div>
            {error && <div className="p-4 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 rounded-md">{error}</div>}
            <ResultsTable data={results} employees={uniqueEmployees} certificates={uniqueCertificates} />
          </div>
        );
       case 'error':
        return (
            <div className="text-center space-y-4 p-8 bg-red-50 border border-red-200 rounded-lg">
                <h2 className="text-xl font-semibold text-red-700">An Error Occurred</h2>
                <p className="text-red-600">{error}</p>
                <button onClick={handleReset} className="mt-4 px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors">Try Again</button>
            </div>
        );
      case 'idle':
      default:
        return (
          <div className="w-full space-y-6">
            <FileUpload onFilesSelected={handleFilesSelected} disabled={files.length > 0} />
            {files.length > 0 && (
                <div>
                    <h3 className="font-semibold mb-2">{files.length} PDF(s) selected:</h3>
                    <ul className="text-sm text-slate-600 max-h-48 overflow-y-auto bg-white p-3 rounded-lg border border-slate-200">
                        {files.map((file, i) => <li key={i} className="truncate">{file.name}</li>)}
                    </ul>
                    <div className="mt-6 flex justify-center gap-4">
                        <button onClick={() => setFiles([])} className="px-6 py-3 bg-slate-200 text-slate-800 font-bold rounded-lg hover:bg-slate-300 transition-colors">Clear</button>
                        <button onClick={processFiles} className="px-6 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition-colors">Start Processing</button>
                    </div>
                </div>
            )}
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <main className="w-full max-w-7xl mx-auto flex flex-col items-center justify-center space-y-8">
        <header className="text-center">
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">AI Certificate Tracker</h1>
            <p className="mt-3 text-lg text-slate-600 max-w-3xl mx-auto">Automatically create an employee training matrix. Just upload your PDF certificates and let AI do the hard work.</p>
        </header>
        <div className="w-full max-w-4xl p-8 bg-slate-100 rounded-2xl shadow-lg border border-slate-200 flex items-center justify-center">
            {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;
