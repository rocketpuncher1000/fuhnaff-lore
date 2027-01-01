import type { Ref } from "react";
import { Search } from "lucide-react";

type Props = { value: string; onChange: (value: string) => void; inputRef?: Ref<HTMLInputElement> };

export default function SearchBox({ value, onChange, inputRef }: Props) {
  return (
    <div className="relative flex items-center w-full">
      <Search aria-hidden="true" className="absolute left-2.5 w-3.5 h-3.5 text-ink/60" />
      <input
        ref={inputRef}
        type="search"
        aria-label="Search the archive"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="search the files"
        className="w-full bg-paper text-ink font-mono text-base md:text-xs pl-8 pr-3 py-1.5 md:py-2 rounded-[2px] border border-ink/25 placeholder:text-ink/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-marquee"
      />
    </div>
  );
}
