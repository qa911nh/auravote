import Header from "@/components/Header";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { fetchFeaturedEvent } from "@/lib/supabase-helpers";
import { useAdmin } from "@/contexts/AdminContext";

const Index = () => {
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAdmin) {
      fetchFeaturedEvent().then((event) => {
        if (event) {
          navigate(`/audience/${event.slug}`, { replace: true });
        }
      });
    }
  }, [isAdmin, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="flex items-center justify-center px-6 py-20">
        <p className="text-muted-foreground">No featured event available.</p>
      </main>
    </div>
  );
};

export default Index;
