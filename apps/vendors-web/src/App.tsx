import React from "react";
import { MundusAccountProvider } from "@mundus/web-auth";
import { VendorsPage } from "./vendors/VendorsPage";

const App: React.FC = () => {
  return (
    <MundusAccountProvider>
      <VendorsPage />
    </MundusAccountProvider>
  );
};

export default App;
