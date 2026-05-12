import "@/styles/globals.css";
import "@solana/wallet-adapter-react-ui/styles.css";
import Head from "next/head";
import { useState, useEffect, createContext, useMemo } from "react";
import type { AppProps } from "next/app";
import { AnonAadhaarProvider } from "@anon-aadhaar/react";
import { Header } from "../components/Header";
import { Footer } from "@/components/Footer";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";

export const AppContext = createContext({
  isTestMode: false,
  setIsTestMode: (isTest: boolean) => {},
});

export default function App({ Component, pageProps }: AppProps) {
  const [ready, setReady] = useState(false);
  const [isTestMode, setIsTestMode] = useState<boolean>(true); // default to test mode

  // You can also provide a custom RPC endpoint
  const endpoint = useMemo(() => clusterApiUrl("devnet"), []);
  const wallets = useMemo(() => [], []);

  useEffect(() => {
    setReady(true);
  }, []);

  return (
    <>
      <Head>
        <title>ZK-Gated Token Faucet</title>
        <meta property="og:title" content="ZK-Gated Token Faucet" key="title" />
        <meta
          property="og:description"
          name="description"
          content="Claim tokens on Solana using Anon Aadhaar ZK Proofs."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      {ready ? (
        <ConnectionProvider endpoint={endpoint}>
          <WalletProvider wallets={wallets} autoConnect>
            <WalletModalProvider>
              <AppContext.Provider
                value={{
                  isTestMode,
                  setIsTestMode,
                }}
              >
                <AnonAadhaarProvider _useTestAadhaar={isTestMode}>
                  <div className="relative min-h-screen flex flex-col justify-between">
                    <div className="flex-grow">
                      <Header />
                      <Component {...pageProps} />
                    </div>
                    <Footer
                      isDisplayed={false}
                      setIsDisplayed={() => {}}
                    />
                  </div>
                </AnonAadhaarProvider>
              </AppContext.Provider>
            </WalletModalProvider>
          </WalletProvider>
        </ConnectionProvider>
      ) : null}
    </>
  );
}
