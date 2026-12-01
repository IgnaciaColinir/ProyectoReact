import { useState } from "react";
import HeaderBrand from "../molecules/HeaderBrand";
import HeaderNavigation from "../molecules/HeaderNavigation";
import HeaderActions from "../molecules/HeaderActions";

export const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="header">
      <div className="header-container">
        <HeaderBrand />

        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)}>
          ☰
        </button>

        <div className={`header-menu ${menuOpen ? "active" : ""}`}>
          <HeaderNavigation />
        </div>

        <HeaderActions />
      </div>
    </header>
  );
};
