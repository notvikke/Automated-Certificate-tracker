// This informs TypeScript that the XLSX object is globally available from the CDN script.
declare var XLSX: any;

import { CertificateData } from '../types';

export const generateAndDownloadExcel = (data: CertificateData[], employees: string[], certificates: string[]) => {
  if (data.length === 0) {
    alert("No data to export.");
    return;
  }

  // Header row
  const header = ["Certificate", ...employees];
  const rows: (string | number)[][] = [header];

  // Create a map for quick lookup: Certificate -> Set of Employees
  const dataMap = new Map<string, Set<string>>();
  data.forEach(item => {
    if (!dataMap.has(item.certificateName)) {
      dataMap.set(item.certificateName, new Set());
    }
    dataMap.get(item.certificateName)!.add(item.employeeName);
  });

  // Create rows for each certificate
  certificates.forEach(cert => {
    const row = [cert];
    employees.forEach(emp => {
      const hasCert = dataMap.get(cert)?.has(emp) || false;
      row.push(hasCert ? "✔" : "");
    });
    rows.push(row);
  });

  // Calculate totals for each employee
  const employeeTotals = new Map<string, number>();
  employees.forEach(emp => employeeTotals.set(emp, 0)); // Initialize totals
  data.forEach(item => {
    // Only count valid employees from the list
    if (employeeTotals.has(item.employeeName)) {
      employeeTotals.set(item.employeeName, employeeTotals.get(item.employeeName)! + 1);
    }
  });

  // Add a blank row for spacing before the total
  rows.push([]);

  // Add the "Total" row at the end
  const totalRow: (string | number)[] = ["Total"];
  employees.forEach(emp => {
    totalRow.push(employeeTotals.get(emp) || 0);
  });
  rows.push(totalRow);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Certificate Matrix");

  // Auto-fit columns for better readability
  const colWidths = header.map(h => ({ wch: h.length + 5 }));
  colWidths[0].wch = Math.max(30, ...certificates.map(c => c.length + 5));
  ws['!cols'] = colWidths;

  XLSX.writeFile(wb, "Certificate_Tracker.xlsx");
};
