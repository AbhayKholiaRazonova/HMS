import { brand } from "@/mocks/data";
import { ShieldCheck, Building2, UsersRound } from "lucide-react";
import { Brand, Theme } from "@/components/common";
function Hospital() {
  return (
    <svg
      viewBox="0 0 720 330"
      className="w-full"
      aria-label="Hospital campus at dusk"
      role="img"
    >
      <defs>
        <pattern
          id="windows"
          width="34"
          height="31"
          patternUnits="userSpaceOnUse"
        >
          <rect width="23" height="19" fill="#185369" />
          <path d="M2 17V2H21" stroke="#358995" fill="none" />
        </pattern>
        <pattern id="side" width="22" height="30" patternUnits="userSpaceOnUse">
          <rect width="14" height="20" fill="#123950" />
        </pattern>
        <linearGradient id="glass" x2="0" y2="1">
          <stop stopColor="#83ded2" />
          <stop offset="1" stopColor="#277988" />
        </linearGradient>
      </defs>
      <circle cx="390" cy="205" r="197" fill="#4fcebe" opacity=".09" />
      <circle cx="390" cy="205" r="166" fill="#4fcebe" opacity=".09" />
      {[89, 154, 112, 190, 133, 78, 116, 204, 132, 166, 87, 134].map((h, i) => (
        <rect
          key={i}
          x={i * 64}
          y={320 - h}
          width="59"
          height={h}
          fill="#236074"
          opacity=".45"
        />
      ))}
      <path fill="#2c7581" d="M129 304V140l170-27v191M456 303V122l144 28v153" />
      <rect x="143" y="160" width="429" height="133" fill="url(#windows)" />
      <path d="M262 298V55l161-23v266" fill="url(#glass)" />
      <path d="M423 32l74 29v237h-74" fill="#286779" />
      <rect x="435" y="89" width="53" height="179" fill="url(#side)" />
      <rect x="277" y="120" width="133" height="139" fill="url(#windows)" />
      <path stroke="#effffb" strokeWidth="13" d="M346 62v43m-22-21h44" />
      <path d="M222 306v-66h238v66" fill="#174659" />
      <path d="M210 238h266" stroke="#78dbcf" strokeWidth="9" />
      <path fill="#73cfc4" d="M304 253h75v53h-75z" />
      <path stroke="#164356" strokeWidth="4" d="M341 251v53M306 266h72" />
      {[87, 125, 175, 530, 580, 631].map((x, i) => (
        <g key={x}>
          <rect
            x={x - 19}
            y={201 + (i % 3) * 18}
            width="39"
            height={74 - (i % 3) * 12}
            rx="20"
            fill={i % 2 ? "#27968e" : "#47b5a7"}
          />
          <path stroke="#125164" strokeWidth="4" d={"M" + x + " 250v52"} />
        </g>
      ))}
      <path
        stroke="#47b5a7"
        strokeWidth="2"
        d="M35 305h650M105 316h137m234 0h72"
      />
    </svg>
  );
}
export default function AuthLayout({ children }) {
  return (
    <main className="auth-screen grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden lg:flex flex-col justify-between bg-[linear-gradient(145deg,#091f39_25%,#104e60)] text-white overflow-hidden">
        <div className="px-[10%] pt-12">
          <Brand />
          <div className="mt-[12vh] max-w-lg">
            <h2 className="mt-5 text-[clamp(38px,3.7vw,66px)] leading-[1.09] font-semibold tracking-tight">
              Connected teams.
              <br />
              <span className="text-teal-200">Better care.</span>
            </h2>
            <div className="mt-6 max-w-md text-slate-200 leading-7 text-base">
              One secure workspace for clinical teams, hospital operations and
              patient services.
            </div>
            <div className="flex gap-5 mt-7 text-sm text-teal-100">
              {[ShieldCheck, Building2, UsersRound].map((Icon, i) => (
                <span key={i} className="flex items-center gap-2">
                  <Icon size={17} />
                  {["Role-based access", "Multi-facility", "Care teams"][i]}
                </span>
              ))}
            </div>
          </div>
        </div>
        <Hospital />
      </aside>
      <section className="flex flex-col px-6 py-7 sm:px-12">
        <div className="flex justify-between items-center">
          <div className="lg:invisible">
            <Brand />
          </div>
          <Theme />
        </div>
        <div className="w-full max-w-[410px] mx-auto my-auto py-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3 py-1.5 mb-6">
            <span className="size-2 rounded-full bg-teal-500" /> Demo
            environment
          </div>
          {children}
        </div>
        <p className="text-center text-xs">{brand} · Synthetic data only</p>
      </section>
    </main>
  );
}
