import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function seed() {
  const profileData = {
    fullName: "Yudriqul Aulia",
    roleId: "Full-Stack Web Developer",
    roleEn: "Full-Stack Web Developer",
    level: "Open to Collaborate",
    aboutId:
      "Lulusan Sarjana dengan fokus pada pengembangan aplikasi web full-stack end-to-end. Berpengalaman membangun dan memelihara sistem skala enterprise seperti platform Vendor Management System (VMS), integrasi API SAP, serta aplikasi e-commerce modern. Terbiasa bekerja dengan ekosistem JavaScript/TypeScript, PHP/Laravel, serta manajemen basis data PostgreSQL.",
    aboutEn:
      "Bachelor graduate focused on end-to-end full-stack web application development. Experienced in building and maintaining enterprise systems such as Vendor Management System (VMS) platforms, SAP API integrations, and modern e-commerce applications using JavaScript/TypeScript, PHP/Laravel, and PostgreSQL.",
    imageUrl:
      "https://4hb5g34gc9.ufs.sh/f/CacFL4EqKm1SgEElhE40CSayzAVdviM96lQuLwqbI8fmkUPn",
    email: "yudriqul2nd@gmail.com",
    location: "Jakarta Selatan, DKI Jakarta, Indonesia",
    cvUrl:
      "https://4hb5g34gc9.ufs.sh/f/CacFL4EqKm1SDNXF9mhdOGRyZBb7rPs43pm8V6L5hCMjEzxT",
  };

  const profile = await prisma.profile.upsert({
    where: { id: 1 },
    update: profileData,
    create: { id: 1, ...profileData },
  });

  const categoriesSeed = [
    { name: "Frontend Development", iconName: "Layout" },
    { name: "Backend Development", iconName: "Server" },
    { name: "Database & BaaS", iconName: "Database" },
    { name: "DevOps, Tools & Security", iconName: "Shield" },
  ];

  const categoriesByName = new Map<string, number>();
  for (const cat of categoriesSeed) {
    const record = await prisma.skillCategory.upsert({
      where: { name: cat.name },
      update: { iconName: cat.iconName },
      create: cat,
    });
    categoriesByName.set(record.name, record.id);
  }

  const skillsSeed = [
    {
      name: "React",
      categoryName: "Frontend Development",
      iconName: "Code",
      proficiency: 92,
    },
    {
      name: "Next.js",
      categoryName: "Frontend Development",
      iconName: "Code",
      proficiency: 92,
    },
    {
      name: "TypeScript",
      categoryName: "Frontend Development",
      iconName: "FileCode",
      proficiency: 90,
    },
    {
      name: "JavaScript (ES6+)",
      categoryName: "Frontend Development",
      iconName: "FileCode",
      proficiency: 92,
    },
    {
      name: "Tailwind CSS",
      categoryName: "Frontend Development",
      iconName: "Palette",
      proficiency: 90,
    },
    {
      name: "HeroUI",
      categoryName: "Frontend Development",
      iconName: "Layout",
      proficiency: 85,
    },
    {
      name: "TanStack Query",
      categoryName: "Frontend Development",
      iconName: "RefreshCw",
      proficiency: 86,
    },
    {
      name: "Node.js",
      categoryName: "Backend Development",
      iconName: "Server",
      proficiency: 88,
    },
    {
      name: "Fastify",
      categoryName: "Backend Development",
      iconName: "Zap",
      proficiency: 88,
    },
    {
      name: "PHP",
      categoryName: "Backend Development",
      iconName: "Code",
      proficiency: 85,
    },
    {
      name: "Laravel",
      categoryName: "Backend Development",
      iconName: "Server",
      proficiency: 88,
    },
    {
      name: "RESTful API",
      categoryName: "Backend Development",
      iconName: "Globe",
      proficiency: 90,
    },
    {
      name: "SAP Integration",
      categoryName: "Backend Development",
      iconName: "Link",
      proficiency: 82,
    },
    {
      name: "PostgreSQL",
      categoryName: "Database & BaaS",
      iconName: "Database",
      proficiency: 88,
    },
    {
      name: "Supabase",
      categoryName: "Database & BaaS",
      iconName: "Database",
      proficiency: 85,
    },
    {
      name: "SQL Optimization",
      categoryName: "Database & BaaS",
      iconName: "Database",
      proficiency: 84,
    },
    {
      name: "Git",
      categoryName: "DevOps, Tools & Security",
      iconName: "GitBranch",
      proficiency: 90,
    },
    {
      name: "Docker & Proxmox",
      categoryName: "DevOps, Tools & Security",
      iconName: "Container",
      proficiency: 82,
    },
    {
      name: "Vercel",
      categoryName: "DevOps, Tools & Security",
      iconName: "Cloud",
      proficiency: 88,
    },
    {
      name: "Web Security (XSS/CORS)",
      categoryName: "DevOps, Tools & Security",
      iconName: "Shield",
      proficiency: 84,
    },
  ];

  const skillsByName = new Map<string, number>();
  for (const s of skillsSeed) {
    const categoryId = categoriesByName.get(s.categoryName) ?? null;
    const record = await prisma.skill.upsert({
      where: { name: s.name },
      update: {
        categoryId,
        iconName: s.iconName,
        proficiency: s.proficiency,
      },
      create: {
        name: s.name,
        categoryId,
        iconName: s.iconName,
        proficiency: s.proficiency,
      },
    });
    skillsByName.set(record.name, record.id);
  }

  const issuersSeed = [
    { name: "Certiport (MyEduSolve)", logoUrl: null },
    { name: "BNSP", logoUrl: null },
    { name: "DBS Foundation & Dicoding", logoUrl: null },
    { name: "Microsoft & Dicoding", logoUrl: null },
    { name: "Dicoding & Binar Academy", logoUrl: null },
  ];

  const issuersByName = new Map<string, number>();
  for (const issuer of issuersSeed) {
    const record = await prisma.certificateIssuer.upsert({
      where: { name: issuer.name },
      update: { logoUrl: issuer.logoUrl },
      create: issuer,
    });
    issuersByName.set(record.name, record.id);
  }

  const socialSeed = [
    {
      profileId: profile.id,
      name: "GitHub",
      handle: "Hychtclyff",
      url: "https://github.com/Hychtclyff",
      iconName: "Github",
      bgColor: "#1e293b",
    },
    {
      profileId: profile.id,
      name: "LinkedIn",
      handle: "yudriqul-aulia",
      url: "https://www.linkedin.com/in/yudriqul-aulia",
      iconName: "Linkedin",
      bgColor: "#2563eb",
    },
    {
      profileId: profile.id,
      name: "Instagram",
      handle: "qulqull_",
      url: "https://www.instagram.com/qulqull_/",
      iconName: "Instagram",
      bgColor: "#db2777",
    },
  ];

  for (const social of socialSeed) {
    const existing = await prisma.socialLink.findFirst({
      where: { profileId: social.profileId, name: social.name },
    });
    if (existing) {
      await prisma.socialLink.update({
        where: { id: existing.id },
        data: social,
      });
    } else {
      await prisma.socialLink.create({ data: social });
    }
  }

  const experiencesSeed = [
    {
      company:
        "PT Sinergi Informatika Semen Indonesia (PT SISI) — Jakarta Selatan",
      roleId: "Software Engineer Intern (Program MagangHub)",
      roleEn: "Software Engineer Intern (MagangHub Program)",
      period: "Agustus 2026 – Februari 2027",
      jobType: "Internship",
      descId:
        "Bergabung pada fase berjalan (mid-project support) untuk platform pengadaan enterprise eProcureMIND (PROCSI). Menangani modul Vendor Management System (VMS), alur Due Diligence, integrasi endpoint SAP, migrasi soft-delete, serta troubleshooting PostgreSQL produksi.",
      descEn:
        "Joined mid-project support for the enterprise e-procurement platform eProcureMIND (PROCSI). Handled Vendor Management System (VMS), Due Diligence flows, SAP endpoint integrations, soft-delete migrations, and production PostgreSQL troubleshooting.",
    },
    {
      company: "PT Angkasa Pura Indonesia (Kantor Cabang Jambi)",
      roleId: "Full-Stack Developer Intern",
      roleEn: "Full-Stack Developer Intern",
      period: "Periode Magang Studi S1",
      jobType: "Internship",
      descId:
        "Merancang dan mengembangkan Sistem Informasi Manajemen Kinerja secara full-stack untuk mendukung digitalisasi evaluasi kinerja internal.",
      descEn:
        "Designed and developed a full-stack Performance Management Information System to support digital internal performance evaluations.",
    },
  ];

  for (const exp of experiencesSeed) {
    const existing = await prisma.experience.findFirst({
      where: { company: exp.company, roleId: exp.roleId },
    });
    if (existing) {
      await prisma.experience.update({ where: { id: existing.id }, data: exp });
    } else {
      await prisma.experience.create({ data: exp });
    }
  }

  const educationData = {
    school: "Universitas Jambi",
    degreeId: "Sarjana (S1) Sistem Informasi",
    degreeEn: "B.Sc. Information Systems",
    period: "3,9 Tahun (Lulus < Agustus 2026)",
    descId:
      "Fokus pada pengembangan aplikasi web full-stack, arsitektur sistem, dan publikasi riset.",
    descEn:
      "Focused on full-stack web application development, system architecture, and research publication.",
    researchUrl:
      "https://ejurnal.seminar-id.com/index.php/josh/article/view/9461",
  };

  const existingEducation = await prisma.education.findFirst({
    where: { school: educationData.school },
  });
  if (existingEducation) {
    await prisma.education.update({
      where: { id: existingEducation.id },
      data: educationData,
    });
  } else {
    await prisma.education.create({ data: educationData });
  }

  const certificationsSeed = [
    {
      name: "IT Specialist: JavaScript",
      issuerId: issuersByName.get("Certiport (MyEduSolve)") ?? null,
      year: "2024",
      credentialId: "CERTIPORT-JS",
      descId:
        "Sertifikasi kompetensi internasional dalam logika pemrograman JavaScript, manipulasi DOM, dan standar pengembangan web modern.",
      descEn:
        "International competency certification in JavaScript programming logic, DOM manipulation, and modern web standards.",
    },
    {
      name: "Keamanan Siber Muda (Junior Cybersecurity)",
      issuerId: issuersByName.get("BNSP") ?? null,
      year: "2025",
      credentialId: "BNSP-VSGA-2025",
      descId:
        "Sertifikasi kompetensi nasional untuk identifikasi kerentanan dasar, pengamanan sistem, dan prinsip keamanan siber.",
      descEn:
        "National competency certification for basic vulnerability identification, system hardening, and cybersecurity principles.",
    },
    {
      name: "DBS Foundation Coding Camp 2026",
      issuerId: issuersByName.get("DBS Foundation & Dicoding") ?? null,
      year: "2026",
      credentialId: "DBS-CC-2026",
      descId:
        "Program pelatihan intensif jalur pengembangan perangkat lunak tingkat menengah (intermediate) dan keterampilan profesional.",
      descEn:
        "Intensive intermediate software development training program and professional engineering skills.",
    },
    {
      name: "Microsoft Elevate Training Center (METC) — AI & Cloud",
      issuerId: issuersByName.get("Microsoft & Dicoding") ?? null,
      year: "2025",
      credentialId: "METC-AI-CLOUD",
      descId:
        "Pelatihan penerapan layanan cloud Microsoft Azure, Microsoft Fabric, dan teknologi Generative AI.",
      descEn:
        "Training on Microsoft Azure cloud services, Microsoft Fabric, and Generative AI technologies.",
    },
    {
      name: "Full-Stack Web Development & React Specialization",
      issuerId: issuersByName.get("Dicoding & Binar Academy") ?? null,
      year: "2024",
      credentialId: "BINAR-MSIB-7",
      descId:
        "Rangkaian kelulusan program pengembangan aplikasi web front-end (React) dan back-end berbasis standar industri.",
      descEn:
        "Industry-standard front-end (React) and back-end web application development specialization.",
    },
  ];

  for (const cert of certificationsSeed) {
    const existing = await prisma.certification.findFirst({
      where: { name: cert.name },
    });
    if (existing) {
      await prisma.certification.update({
        where: { id: existing.id },
        data: cert,
      });
    } else {
      await prisma.certification.create({ data: cert });
    }
  }
}

async function main() {
  try {
    await seed();
    console.info("Seed completed successfully.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
