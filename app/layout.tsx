export const metadata = {
  title: 'AI Job Interviewer — TechUnity',
  description: 'Round 1 AI-Led Screening Platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: '#07091a' }}>
        {children}
      </body>
    </html>
  );
}
