export interface CertificateIssuerDTO {
  id: number;
  name: string;
  logoUrl: string | null;
}

export interface CertificationDTO {
  id: number;
  name: string;
  issuerId: number | null;
  issuer: string;
  year: string | null;
  url: string | null;
  imageUrl: string | null;
  credentialId: string | null;
  descId: string | null;
  descEn: string | null;
  createdAt: string;
  updatedAt: string;
}
