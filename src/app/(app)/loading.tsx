import { LogoMark } from "@/components/icons";

export default function AppLoading() {
  return (
    <div className="grid flex-1 place-items-center" role="status" aria-label="Loading">
      <LogoMark className="logo-spin h-10 w-10 text-cream-100/80" />
    </div>
  );
}
