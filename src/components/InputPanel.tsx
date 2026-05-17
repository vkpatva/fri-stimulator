"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FIELD_PRESETS } from "@/lib/field";
import type { SimulatorConfig } from "@/lib/simulator";

type Props = {
  config: SimulatorConfig;
  updateConfig: (p: Partial<SimulatorConfig>) => void;
  onRun: () => void;
  error: string | null;
};

export default function InputPanel({ config, updateConfig, onRun, error }: Props) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Input</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs
          value={config.mode}
          onValueChange={(v) =>
            updateConfig({ mode: v as SimulatorConfig["mode"] })
          }
        >
          <TabsList className="w-full">
            <TabsTrigger value="canonical" className="flex-1 text-xs">
              Canonical
            </TabsTrigger>
            <TabsTrigger value="equation" className="flex-1 text-xs">
              Equation
            </TabsTrigger>
            <TabsTrigger value="r1cs" className="flex-1 text-xs">
              R1CS
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {config.mode === "equation" && (
          <>
            <div>
              <Label>Equation</Label>
              <Input
                value={config.equation ?? ""}
                onChange={(e) => updateConfig({ equation: e.target.value })}
                placeholder="x*x + x = 12"
                className="font-mono"
              />
            </div>
            <div>
              <Label>Witness x</Label>
              <Input
                value={String(config.witness ?? 3)}
                onChange={(e) =>
                  updateConfig({ witness: BigInt(e.target.value || "0") })
                }
                className="font-mono"
              />
            </div>
          </>
        )}

        {config.mode === "r1cs" && (
          <div className="space-y-2 text-xs">
            <Label>Matrix A (rows ; separated)</Label>
            <Input
              placeholder="0 1 0; 1 1 0"
              onChange={(e) => updateConfig({ r1csA: e.target.value })}
            />
            <Label>Matrix B</Label>
            <Input onChange={(e) => updateConfig({ r1csB: e.target.value })} />
            <Label>Matrix C</Label>
            <Input onChange={(e) => updateConfig({ r1csC: e.target.value })} />
            <Label>Witness z</Label>
            <Input
              placeholder="1, 3, 9"
              onChange={(e) => updateConfig({ witnessStr: e.target.value })}
            />
          </div>
        )}

        {config.mode === "canonical" && (
          <p className="text-sm text-muted-foreground">
            x² + x = 12, x = 3, F₁₇, |D| = 8, ω = 2. Spec test vectors.
          </p>
        )}

        <div>
          <Label>Field</Label>
          <Select
            value={config.fieldLabel}
            onValueChange={(v) => v && updateConfig({ fieldLabel: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FIELD_PRESETS.map((f) => (
                <SelectItem key={f.label} value={f.label}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Blowup factor</Label>
          <Select
            value={String(config.blowup)}
            onValueChange={(v) => v && updateConfig({ blowup: Number(v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2, 4, 8].map((b) => (
                <SelectItem key={b} value={String(b)}>
                  {b}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Queries</Label>
          <Input
            type="number"
            min={1}
            max={80}
            value={config.numQueries}
            onChange={(e) =>
              updateConfig({ numQueries: Number(e.target.value) || 1 })
            }
          />
        </div>

        <div className="flex items-center justify-between">
          <Label>Cheating prover</Label>
          <Switch
            checked={config.cheaterMode}
            onCheckedChange={(c) => updateConfig({ cheaterMode: c })}
          />
        </div>

        <div className="flex items-center justify-between">
          <Label>Toy hash (traceable)</Label>
          <Switch
            checked={config.hashMode === "toy"}
            onCheckedChange={(c) =>
              updateConfig({ hashMode: c ? "toy" : "sha256" })
            }
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button className="w-full" onClick={onRun}>
          Run simulation
        </Button>
      </CardContent>
    </Card>
  );
}
