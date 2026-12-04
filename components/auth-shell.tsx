import { Logo, IMG } from "./ui";

export function AuthShell({ quote, children }: { quote: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#5e6855] text-white lg:block">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${IMG.campus})` }} />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#1a231be0,#242b21b8_60%,#242b2150)]" />
        <div className="relative flex h-full flex-col justify-between p-14">
          <Logo light />
          <div>
            <p className="eyebrow text-[#e5e9db]"><span className="dot" />Campus to career</p>
            <p className="mt-6 max-w-md font-serif text-5xl leading-[1.05] tracking-[-0.055em]">{quote}</p>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#e1e4d9]">Verified academics · Tracked performance</p>
        </div>
      </div>
      <div className="flex flex-col justify-center px-6 py-12 sm:px-14">
        <div className="mb-10 lg:hidden"><Logo /></div>
        <div className="mx-auto w-full max-w-lg">{children}</div>
      </div>
    </main>
  );
}
