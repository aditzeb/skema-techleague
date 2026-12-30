import { HomeNavbar } from "./HomeNavbar";
import { HomeHero } from "./HomeHero";
import { HomeInteractiveDemo } from "./HomeInteractiveDemo";
import { HomeAgentPillars } from "./HomeAgentPillars";
import { HomeEconomicImpact } from "./HomeEconomicImpact";
import { HomeTeamSection } from "./HomeTeamSection";
import { HomeFooter } from "./HomeFooter";

export function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#111827] flex flex-col">
      <HomeNavbar />
      <main className="flex-1">
        <HomeHero />
        <HomeInteractiveDemo />
        <HomeAgentPillars />
        <HomeEconomicImpact />
        <HomeTeamSection />
      </main>
      <HomeFooter />
    </div>
  );
}
