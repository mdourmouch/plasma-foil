import { HoloBadge } from "@/src/HoloBadge";

// Official AWS Certification badges (Credly), self-hosted: CSS masks need same-origin images.
const badges = [
  ["cloud-practitioner", "AWS Certified Cloud Practitioner"],
  ["ai-practitioner", "AWS Certified AI Practitioner"],
  ["solutions-architect-associate", "AWS Certified Solutions Architect – Associate"],
  ["developer-associate", "AWS Certified Developer – Associate"],
  ["cloudops-engineer-associate", "AWS Certified CloudOps Engineer – Associate"],
  ["data-engineer-associate", "AWS Certified Data Engineer – Associate"],
  ["machine-learning-engineer-associate", "AWS Certified Machine Learning Engineer – Associate"],
  ["solutions-architect-professional", "AWS Certified Solutions Architect – Professional"],
  ["devops-engineer-professional", "AWS Certified DevOps Engineer – Professional"],
  ["generative-ai-developer-professional", "AWS Certified Generative AI Developer – Professional"],
  ["security-specialty", "AWS Certified Security – Specialty"],
  ["advanced-networking-specialty", "AWS Certified Advanced Networking – Specialty"],
];

export default function Page() {
  return (
    <main style={{ display: "flex", flexWrap: "wrap", gap: 40, justifyContent: "center", padding: 48, maxWidth: 1200 }}>
      {badges.map(([file, alt]) => (
        <HoloBadge key={file} src={`${process.env.BASE_PATH}/badges/${file}.png`} alt={alt} size={180} />
      ))}
    </main>
  );
}
