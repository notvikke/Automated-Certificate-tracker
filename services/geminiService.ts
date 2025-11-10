
import { GoogleGenAI, Type } from "@google/genai";
import { CertificateData } from '../types';

// The API key is injected from the environment.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

const schema = {
  type: Type.OBJECT,
  properties: {
    employeeName: {
      type: Type.STRING,
      description: "The full name of the person who was awarded the certificate. If no name is found, return 'Unknown'.",
    },
    certificateName: {
      type: Type.STRING,
      description: "The official name or title of the certificate or course completed. If no title is found, return 'Unknown Certificate'.",
    },
  },
  required: ['employeeName', 'certificateName'],
};

export const extractCertificateInfo = async (
  pdfBase64: string,
  fileName: string
): Promise<CertificateData> => {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { text: "Extract the employee's name and the certificate's title from this document. The employee name is the recipient of the certificate and should be a person's full name. Exclude organizational terms, roles, or honorifics like 'Karmayogi' from the name itself. The certificate title is the name of the course or achievement. Provide a definitive answer even if uncertain." },
          {
            inlineData: {
              data: pdfBase64,
              mimeType: 'application/pdf',
            },
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    });

    const jsonText = response.text.trim();
    const data = JSON.parse(jsonText);
    
    return {
      employeeName: data.employeeName || 'Unknown',
      certificateName: data.certificateName || 'Unknown Certificate',
      sourceFile: fileName,
    };
};
