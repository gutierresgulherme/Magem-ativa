/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from "react";
import { 
  Calculator, 
  Package, 
  Truck, 
  Percent, 
  Settings, 
  TrendingUp, 
  AlertTriangle,
  Layers,
  Box,
  Coins,
  ArrowRight,
  ShoppingBag,
  Store,
  LogOut,
  LogIn,
  Trash2,
  User as UserIcon,
  Cloud,
  CloudOff
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useFirebase } from "./components/FirebaseProvider";
import { db } from "./lib/firebase";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  orderBy,
  setDoc
} from "firebase/firestore";

// Error handling helper as per skill requirements
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null, authUser: any) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authUser?.uid,
      email: authUser?.email,
      emailVerified: authUser?.emailVerified,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

// Google Font Import
const FontImport = () => (
  <style>
    {`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');`}
  </style>
);

type ProductType = "metal" | "3d";

interface MarginResult {
  margin: number;
  price: number;
  profit: number;
}

export default function App() {
  const { user, loading: authLoading, signInWithGoogle, logout } = useFirebase();
  const [productType, setProductType] = useState<ProductType>("metal");
  const [productName, setProductName] = useState<string>("");
  const [marketplace, setMarketplace] = useState<string>("Shopee");
  const [savedProducts, setSavedProducts] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Real-time Firestore sync
  useEffect(() => {
    if (!user) {
      setSavedProducts([]);
      return;
    }

    setIsSyncing(true);
    const q = query(
      collection(db, "products"),
      where("ownerId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const products = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      }));
      setSavedProducts(products);
      setIsSyncing(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "products", user);
      setIsSyncing(false);
    });

    return () => unsubscribe();
  }, [user]);

  const saveCurrentProduct = async () => {
    if (!productName.trim()) {
      alert("Por favor, insira um nome para o produto antes de salvar.");
      return;
    }

    if (!user) {
      alert("Você precisa estar logado para salvar produtos na nuvem.");
      return;
    }

    setIsSyncing(true);
    try {
      const newDocRef = doc(collection(db, "products"));
      const productData = {
        id: newDocRef.id,
        name: productName,
        marketplace: marketplace,
        type: productType,
        baseCost,
        filamentCost,
        packagingCost,
        filamentWeight,
        filamentRollPrice,
        fixedFeePerProduct,
        shopeeCommission,
        taxRate,
        referenceMargin,
        ownerId: user.uid,
        date: new Date().toLocaleDateString("pt-BR"),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(newDocRef, productData);
      setProductName(""); // Clear input after save
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "products", user);
      alert("Erro ao salvar produto. Verifique sua conexão.");
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteProduct = async (id: string) => {
    if (!user) return;
    
    setIsSyncing(true);
    try {
      await deleteDoc(doc(db, "products", id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${id}`, user);
      alert("Erro ao excluir produto.");
    } finally {
      setIsSyncing(false);
    }
  };

  const loadProduct = (product: any) => {
    setProductName(product.name);
    setMarketplace(product.marketplace || "Shopee");
    setProductType(product.type);
    setBaseCost(product.baseCost);
    setFilamentCost(product.filamentCost || 0);
    setFilamentWeight(product.filamentWeight || 0);
    setFilamentRollPrice(product.filamentRollPrice || 0);
    setPackagingCost(product.packagingCost);
    setFixedFeePerProduct(product.fixedFeePerProduct);
    setShopeeCommission(product.shopeeCommission);
    setTaxRate(product.taxRate);
    if (product.referenceMargin !== undefined) {
      setReferenceMargin(product.referenceMargin);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteProductItem = (id: string) => {
    deleteProduct(id);
  };
  
  // Cost States
  const [baseCost, setBaseCost] = useState<number>(0);
  const [filamentCost, setFilamentCost] = useState<number>(0);
  const [packagingCost, setPackagingCost] = useState<number>(0);
  
  // 3D Printing Specific States
  const [filamentWeight, setFilamentWeight] = useState<number>(0);
  const [filamentRollPrice, setFilamentRollPrice] = useState<number>(0);
  
  // Tax States
  const [shopeeCommission, setShopeeCommission] = useState<number>(14);
  const [fixedFeePerProduct, setFixedFeePerProduct] = useState<number>(3);
  const [taxRate, setTaxRate] = useState<number>(6);
  
  // Break-even States
  const [monthlyFixedCost, setMonthlyFixedCost] = useState<number>(500);
  const [referenceMargin, setReferenceMargin] = useState<number>(0);

  // Derived Values
  const filamentMaterialCost = (filamentWeight / 1000) * filamentRollPrice;
  const totalCost = (productType === "3d" ? filamentMaterialCost + filamentCost : baseCost) + packagingCost + fixedFeePerProduct;
  const totalTaxPercent = (shopeeCommission + taxRate) / 100;

  const margins = [10, 15, 20, 25, 30, 35];
  const [results, setResults] = useState<MarginResult[]>([]);

  useEffect(() => {
    const calculatedResults = margins.map(m => {
      const marginDecimal = m / 100;
      const divisor = 1 - marginDecimal - totalTaxPercent;
      
      // Prevent division by zero or negative values
      if (divisor <= 0) {
        return { margin: m, price: 0, profit: 0 };
      }
      
      const price = totalCost / divisor;
      const profit = price * marginDecimal;
      
      return { margin: m, price: price || 0, profit: profit || 0 };
    });
    setResults(calculatedResults);
  }, [totalCost, totalTaxPercent]);

  // Break-even Calculations
  const selectedResult = results.find(r => r.margin === referenceMargin);
  const unitsToBreakEven = selectedResult && selectedResult.profit > 0 
    ? Math.ceil(monthlyFixedCost / selectedResult.profit) 
    : 0;
  const revenueToBreakEven = unitsToBreakEven * (selectedResult?.price || 0);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const getMarginBadgeColor = (margin: number) => {
    if (margin <= 15) return "bg-red-500/20 text-red-400 border-red-500/30";
    if (margin <= 25) return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
    return "bg-green-500/20 text-green-400 border-green-500/30";
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white font-['Inter',sans-serif] selection:bg-cyan-500/30">
      <FontImport />
      
      <div className="max-w-4xl mx-auto px-4 py-8 md:py-12">
        {/* Header */}
        <header className="flex flex-col md:flex-row items-center justify-between mb-10 gap-6">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500 to-purple-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>
              <div className="relative w-14 h-14 bg-[#111827] border border-white/10 rounded-2xl flex items-center justify-center shadow-2xl transition-all duration-300 group-hover:scale-[1.02]">
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-purple-600/10 rounded-2xl" />
                <TrendingUp className="w-7 h-7 text-cyan-400" />
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">Margem Ativa</h1>
              <div className="flex items-center gap-2">
                <p className="text-gray-400 text-sm">Precificação inteligente para seu negócio</p>
                {isSyncing && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center gap-1 text-[10px] text-cyan-500/70"
                  >
                    <Cloud className="w-3 h-3 animate-pulse" />
                    <span>Sincronizando...</span>
                  </motion.div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {authLoading ? (
              <div className="w-8 h-8 rounded-full bg-white/5 animate-pulse" />
            ) : user ? (
              <div className="flex items-center gap-3 bg-[#111827] border border-white/10 rounded-2xl px-4 py-2">
                <div className="flex flex-col items-end">
                  <span className="text-xs font-semibold text-white truncate max-w-[120px]">{user.displayName}</span>
                  <span className="text-[10px] text-gray-500">Cloud Sync Ativo</span>
                </div>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-8 h-8 rounded-full border border-white/20" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center">
                    <UserIcon className="w-4 h-4 text-white" />
                  </div>
                )}
                <button 
                  onClick={logout}
                  className="p-2 hover:bg-red-500/10 text-red-400/70 hover:text-red-400 rounded-xl transition-all"
                  title="Sair"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={signInWithGoogle}
                className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white px-5 py-2.5 rounded-2xl text-sm font-semibold transition-all group"
              >
                <LogIn className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                Entrar com Google
              </button>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Left Column: Inputs */}
          <div className="space-y-6">
            
            {/* Product Selection */}
            <section className="bg-[#111827] border border-white/5 rounded-2xl p-6 shadow-xl">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4" /> Tipo de Produto
              </h2>
              
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm text-gray-400">Nome do Produto</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                      placeholder="Ex: Torneira Gourmet ou Action Figure"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 p-1 bg-[#0a0a0f] rounded-xl border border-white/5">
                <button
                  onClick={() => setProductType("metal")}
                  className={`py-3 px-4 rounded-lg text-sm font-medium transition-all duration-300 ${
                    productType === "metal" 
                      ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg" 
                      : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
                  }`}
                >
                  Produtos comuns
                </button>
                <button
                  onClick={() => setProductType("3d")}
                  className={`py-3 px-4 rounded-lg text-sm font-medium transition-all duration-300 ${
                    productType === "3d" 
                      ? "bg-gradient-to-r from-purple-600 to-cyan-600 text-white shadow-lg" 
                      : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
                  }`}
                >
                  Impressão 3D
                </button>
              </div>
            </div>
          </section>

            {/* Costs Card */}
            <section className="bg-[#111827] border border-white/5 rounded-2xl p-6 shadow-xl">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Box className="w-4 h-4" /> Custos do Produto
              </h2>
              <div className="space-y-4">
                {productType === "metal" ? (
                  <div className="space-y-1.5">
                    <label className="text-sm text-gray-400 flex justify-between">
                      <span>Custo do Produto / Matéria-prima</span>
                      <span className="text-white font-medium">R$</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={baseCost}
                      onChange={(e) => setBaseCost(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                      className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                      placeholder="0,00"
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-sm text-gray-400 flex justify-between">
                        <span>Peso do Produto (Gramas)</span>
                        <span className="text-white font-medium">g</span>
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={filamentWeight}
                        onChange={(e) => setFilamentWeight(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                        className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                        placeholder="0,00"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm text-gray-400 flex justify-between">
                        <span>Preço do Rolo (1kg)</span>
                        <span className="text-white font-medium">R$</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={filamentRollPrice}
                        onChange={(e) => setFilamentRollPrice(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                        className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                        placeholder="0,00"
                      />
                    </div>
                  </div>
                )}

                <AnimatePresence mode="popLayout">
                  {productType === "3d" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-1.5 overflow-hidden"
                    >
                      <label className="text-sm text-gray-400 flex justify-between">
                        <span>Energia / Desgaste da Máquina</span>
                        <span className="text-white font-medium">R$</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={filamentCost}
                        onChange={(e) => setFilamentCost(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                        className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                        placeholder="0,00"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="space-y-1.5">
                  <label className="text-sm text-gray-400 flex justify-between">
                    <span>Embalagem / Caixa</span>
                    <span className="text-white font-medium">R$</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={packagingCost}
                    onChange={(e) => setPackagingCost(e.target.value === "" ? 0 : parseFloat(e.target.value))}
                    className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                    placeholder="0,00"
                  />
                </div>

              </div>
            </section>

            {/* Taxes Card */}
            <section className="bg-[#111827] border border-white/5 rounded-2xl p-6 shadow-xl">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Percent className="w-4 h-4" /> Taxas e Impostos
              </h2>
              
              <div className="mb-6">
                <label className="text-[10px] text-gray-500 uppercase font-bold mb-3 block text-center sm:text-left tracking-widest">Selecionar Marketplace</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      setShopeeCommission(14);
                      setMarketplace("Shopee");
                    }}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                      marketplace === "Shopee" 
                        ? 'bg-[#ee4d2d]/10 border-[#ee4d2d]/50 text-[#ee4d2d]' 
                        : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${marketplace === "Shopee" ? 'bg-[#ee4d2d] text-white' : 'bg-white/5'}`}>
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">Shopee</span>
                  </button>

                  <button
                    onClick={() => {
                      setShopeeCommission(15);
                      setMarketplace("TikTok");
                    }}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                      marketplace === "TikTok" 
                        ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' 
                        : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${marketplace === "TikTok" ? 'bg-emerald-500 text-white' : 'bg-white/5'}`}>
                      <Store className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">TikTok</span>
                  </button>

                  <button
                    onClick={() => {
                      setShopeeCommission(19);
                      setMarketplace("Mercado Livre");
                    }}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                      marketplace === "Mercado Livre" 
                        ? 'bg-yellow-500/10 border-yellow-500/50 text-yellow-500' 
                        : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${marketplace === "Mercado Livre" ? 'bg-yellow-500 text-black' : 'bg-white/5'}`}>
                      <Store className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">M. Livre</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm text-gray-400 flex justify-between">
                    <span>Comissão E-commerce</span>
                    <span className="text-white font-medium">%</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={shopeeCommission || ""}
                    onChange={(e) => setShopeeCommission(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm text-gray-400 flex justify-between">
                    <span>Custo Fixo por Produto</span>
                    <span className="text-white font-medium">R$</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={fixedFeePerProduct || ""}
                    onChange={(e) => setFixedFeePerProduct(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm text-gray-400 flex justify-between">
                    <span>Imposto Simples Nacional</span>
                    <span className="text-white font-medium">%</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={taxRate || ""}
                    onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white placeholder:text-gray-600"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Results */}
          <div className="space-y-6">
            
            {/* Summary Card */}
            <section className="bg-gradient-to-br from-blue-900/20 to-purple-900/20 border border-white/10 rounded-2xl p-6 shadow-2xl backdrop-blur-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-cyan-400" /> Tabela de Sugestões
                </h2>
                <div className="text-right">
                  <span className="text-xs text-gray-500 block mb-1">Custo Total em Mãos</span>
                  <span className="text-xl font-bold text-white">{formatCurrency(totalCost)}</span>
                </div>
              </div>

              <div className="space-y-3">
                {results.map((res) => (
                  <motion.div
                    key={res.margin}
                    initial={false}
                    animate={{ scale: 1 }}
                    whileHover={{ scale: 1.01 }}
                    onClick={() => setReferenceMargin(res.margin)}
                    className={`border rounded-xl p-4 flex items-center justify-between transition-all cursor-pointer ${
                      referenceMargin === res.margin 
                        ? 'bg-emerald-500/20 border-emerald-500/40 shadow-lg shadow-emerald-900/10' 
                        : 'bg-white/5 border-white/5 hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-md border tracking-wider ${getMarginBadgeColor(res.margin)}`}>
                        {res.margin}%
                      </span>
                      <div>
                        <p className="text-[10px] text-gray-500 uppercase font-semibold">Venda Sugerida</p>
                        <p className="text-lg font-bold text-white leading-tight">
                          {res.price > 0 ? formatCurrency(res.price) : "Inviável"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase font-semibold text-gray-500">Lucro Líquido</p>
                      <p className={`text-lg font-bold leading-tight ${
                        referenceMargin === res.margin ? 'text-emerald-400' : 'text-cyan-400'
                      }`}>
                        {res.profit > 0 ? formatCurrency(res.profit) : "Inviável"}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Break-even Card */}
            <section className="bg-[#111827] border border-white/5 rounded-2xl p-6 shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                <Settings className="w-20 h-20 rotate-12" />
              </div>
              
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-6 flex items-center gap-2 relative z-10">
                <Coins className="w-4 h-4 text-purple-400" /> Previsibilidade de unidades vendidas
              </h2>
              
              <div className="grid grid-cols-1 gap-4 mb-6 relative z-10">
                <div className="space-y-1.5">
                  <label className="text-xs text-gray-500 uppercase font-bold tracking-wider">Margem Alvo para Referência</label>
                  <select
                    value={referenceMargin}
                    onChange={(e) => setReferenceMargin(parseInt(e.target.value))}
                    className="w-full bg-[#1f2937] border border-[#374151] rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-white appearance-none cursor-pointer text-sm"
                  >
                    <option value={0}>Selecione uma margem...</option>
                    {margins.map(m => (
                      <option key={m} value={m}>{m}% de Margem</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
                <div className="bg-[#0a0a0f] border border-white/5 rounded-xl p-5 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] text-gray-500 uppercase font-bold mb-1">Faturamento (100 un)</span>
                  <span className="text-xl font-black text-white">
                    {referenceMargin > 0 && selectedResult && selectedResult.price > 0 ? formatCurrency(selectedResult.price * 100) : "---"}
                  </span>
                </div>
                <div className="bg-gradient-to-br from-emerald-600/20 to-green-600/20 border border-emerald-500/30 rounded-xl p-5 flex flex-col items-center justify-center text-center shadow-lg shadow-emerald-900/10">
                  <span className="text-[10px] text-emerald-400 uppercase font-bold mb-1">Lucro Líquido (100 un)</span>
                  <span className="text-xl font-black text-white">
                    {referenceMargin > 0 && selectedResult && selectedResult.profit > 0 ? formatCurrency(selectedResult.profit * 100) : "---"}
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-gray-500 mt-4 italic text-center relative z-10">
                {referenceMargin > 0 
                  ? `Valores estimados para uma venda de 100 unidades com a margem de ${referenceMargin}%`
                  : "Selecione uma margem para visualizar as projeções de 100 unidades"
                }
              </p>

              <div className="mt-8 relative z-10 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    // Feedback visual ou scroll para resultados
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-[1.5] relative group"
                >
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-cyan-500/20 to-purple-600/20 rounded-xl blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
                  <div className="relative bg-white/5 hover:bg-white/10 border border-white/10 text-white py-4 rounded-xl font-bold transition-all flex items-center justify-center gap-3">
                    <Calculator className="w-5 h-5 group-hover:scale-110 transition-transform text-cyan-400" />
                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-300">Calcular</span>
                  </div>
                </button>
                <button
                  onClick={saveCurrentProduct}
                  disabled={isSyncing}
                  className="flex-1 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed text-white py-4 rounded-xl font-bold transition-all flex items-center justify-center gap-3 shadow-xl shadow-purple-900/20 group"
                >
                  {isSyncing ? (
                    <Cloud className="w-5 h-5 animate-bounce" />
                  ) : (
                    <Box className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  )}
                  {isSyncing ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </section>

        </div>
      </div>

        {/* Saved Products Section (Full Width below grid) */}
        <section className="mt-8 bg-[#111827] border border-white/5 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Package className="w-4 h-4 text-cyan-400" /> Histórico de Produtos Salvos
            </h2>
            {!user && !authLoading && (
              <span className="text-[10px] text-gray-500 bg-white/5 px-2 py-1 rounded-md flex items-center gap-1">
                <CloudOff className="w-3 h-3" /> Offline (Faça login para salvar na nuvem)
              </span>
            )}
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
            {!user ? (
              <div className="col-span-full text-center py-12 border-2 border-dashed border-white/5 rounded-xl">
                <Package className="w-10 h-10 text-gray-700 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">Faça login para visualizar seus produtos salvos na nuvem.</p>
                <button 
                  onClick={signInWithGoogle}
                  className="mt-4 text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition-colors flex items-center gap-2 mx-auto"
                >
                  <LogIn className="w-3 h-3" /> Conectar Agora
                </button>
              </div>
            ) : savedProducts.length === 0 ? (
              <div className="col-span-full text-center py-12 border-2 border-dashed border-white/5 rounded-xl">
                <Package className="w-10 h-10 text-gray-700 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">Nenhum produto salvo para exibir no histórico.</p>
              </div>
            ) : (
              savedProducts.map((product) => (
                <div 
                  key={product.id}
                  className="bg-[#1f2937]/50 border border-white/5 rounded-xl p-4 flex items-center justify-between group hover:border-purple-500/30 transition-all hover:shadow-lg hover:shadow-purple-900/5"
                >
                  <div className="flex-1 min-w-0 mr-4 cursor-pointer" onClick={() => loadProduct(product)}>
                    <h3 className="text-sm font-semibold text-white truncate">{product.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${product.type === '3d' ? 'border-cyan-500/30 text-cyan-400' : 'border-purple-500/30 text-purple-400'}`}>
                        {product.type === '3d' ? '3D' : 'Comum'}
                      </span>
                      {product.marketplace && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                          product.marketplace === 'Shopee' ? 'border-[#ee4d2d]/30 text-[#ee4d2d]' :
                          product.marketplace === 'TikTok' ? 'border-emerald-500/30 text-emerald-400' :
                          'border-yellow-500/30 text-yellow-500'
                        }`}>
                          {product.marketplace}
                        </span>
                      )}
                      <span className="text-[10px] text-gray-500">{product.date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => loadProduct(product)}
                      className="p-2 hover:bg-cyan-500/20 text-cyan-400 rounded-lg transition-colors"
                      title="Carregar valores"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteProductItem(product.id)}
                      className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4 text-gray-500 text-xs">
        </footer>
      </div>
    </div>
  );
}
