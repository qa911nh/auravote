import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Zap } from "lucide-react";

const JoinEvent = () => {
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const navigate = useNavigate();

  const handleJoin = () => {
    if (!code.trim()) return;
    // In a real app, validate code + pin against DB first
    navigate(`/audience/${code.trim().toUpperCase()}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="flex items-center justify-center px-6 py-20">
        <Card className="w-full max-w-sm">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-xl">Join an Event</CardTitle>
            <CardDescription>Enter the event code shared by your host</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">Event Code</Label>
              <Input
                id="code"
                placeholder="e.g. AHM24Q"
                className="text-center text-lg font-mono tracking-widest uppercase"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  // Mock: show PIN field if code looks complete
                  setShowPin(e.target.value.length >= 6);
                }}
              />
            </div>

            {showPin && (
              <div className="space-y-2">
                <Label htmlFor="pin">PIN (if required)</Label>
                <Input
                  id="pin"
                  placeholder="Enter PIN"
                  className="text-center tracking-widest"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </div>
            )}

            <Button className="w-full" size="lg" onClick={handleJoin} disabled={!code.trim()}>
              Join
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default JoinEvent;
