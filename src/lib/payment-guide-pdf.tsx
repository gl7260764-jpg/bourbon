import type { ReactNode } from "react";
import {
  Circle,
  Document,
  Page,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { registerFonts } from "@/lib/invoice-pdf";
import {
  guideName,
  guideSteps,
  recipientLines,
  type GuideMethod,
  type GuideRecipient,
} from "@/lib/payment-guide";

/**
 * The picture that goes with a payment guide: four drawn phone screens, with
 * the button to press on each ringed in gold and OUR email or phone number
 * already typed into the recipient field.
 *
 * Drawn, not screenshotted. These are simplified sketches of each app's
 * flow, so they show the real address the customer must use, they never go
 * out of date with a screenshot's account details, and nothing in them is
 * borrowed from someone else's site.
 *
 * Rendered to a one-page PDF, then rasterised by Cloudinary exactly like the
 * order receipt (uploadInvoiceImage). Node-only, like invoice-pdf.
 */

const GOLD = "#CA8A04";
const GOLD_SOFT = "#FEF3C7";
const DEEP = "#0C0A09";
const STONE = "#57534E";
const MUTED = "#A8A29E";
const LINE = "#E7E5E4";
const FILL = "#F5F5F4";
const BLUE = "#2563EB";
const GREEN = "#16A34A";

const PAGE_W = 560;
const PAGE_H = 860;
const PHONE_W = 150;
const PHONE_H = 262;

const s = StyleSheet.create({
  page: {
    backgroundColor: "#FAFAF9",
    padding: 24,
    fontFamily: "Inter",
    color: DEEP,
  },
  brandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { fontSize: 8, fontWeight: 700, letterSpacing: 2, color: GOLD },
  brandRight: { fontSize: 8, color: MUTED },
  title: { fontFamily: "Playfair", fontWeight: 700, fontSize: 22, marginTop: 8 },
  sendTo: {
    marginTop: 12,
    backgroundColor: DEEP,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  sendToLabel: { fontSize: 8, color: MUTED, textTransform: "uppercase", letterSpacing: 1.2, width: 62 },
  sendToValue: { fontSize: 11, fontWeight: 700, color: "#FACC15" },
  sendToOr: { fontSize: 8, color: MUTED, marginVertical: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 16 },
  cell: { width: 250, alignItems: "center", marginBottom: 14 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 8, width: 236 },
  badge: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
  },
  badgeText: { color: "#FFFFFF", fontSize: 9, fontWeight: 700 },
  caption: { fontSize: 10.5, color: DEEP, lineHeight: 1.35, flex: 1, paddingTop: 1.5 },
  footer: {
    borderTopWidth: 1,
    borderTopColor: LINE,
    paddingTop: 9,
    fontSize: 10,
    color: STONE,
    textAlign: "center",
  },
});

/* ---- Phone primitives --------------------------------------------------- */

function Phone({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        width: PHONE_W,
        height: PHONE_H,
        backgroundColor: DEEP,
        borderRadius: 24,
        padding: 5,
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
          borderRadius: 19,
          overflow: "hidden",
          paddingHorizontal: 9,
          paddingBottom: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            height: 16,
            marginBottom: 4,
          }}
        >
          <Text style={{ fontSize: 5.5, fontWeight: 700, width: 26 }}>9:41</Text>
          <View style={{ width: 38, height: 9, borderRadius: 5, backgroundColor: DEEP }} />
          <View style={{ width: 26, alignItems: "flex-end" }}>
            <View style={{ width: 12, height: 5.5, borderRadius: 1.5, borderWidth: 0.6, borderColor: DEEP }} />
          </View>
        </View>
        {children}
      </View>
    </View>
  );
}

/** The thing to press (or type in): ringed in gold with a tag on its corner. */
function Tap({ children, style, tag = "TAP" }: { children: ReactNode; style?: object; tag?: string }) {
  return (
    <View
      style={{
        borderWidth: 1.4,
        borderColor: GOLD,
        backgroundColor: GOLD_SOFT,
        borderRadius: 6,
        ...style,
      }}
    >
      {children}
      <View
        style={{
          position: "absolute",
          top: -6,
          right: -5,
          backgroundColor: GOLD,
          borderRadius: 4,
          paddingHorizontal: 3,
          paddingVertical: 1,
        }}
      >
        <Text style={{ fontSize: 4.5, fontWeight: 700, color: "#FFFFFF", letterSpacing: 0.4 }}>{tag}</Text>
      </View>
    </View>
  );
}

function Bar({ w, h = 3, color = LINE, mt = 0 }: { w: number; h?: number; color?: string; mt?: number }) {
  return <View style={{ width: w, height: h, borderRadius: h / 2, backgroundColor: color, marginTop: mt }} />;
}

function Avatar({ size = 16, color = "#D6D3D1" }: { size?: number; color?: string }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** A grey placeholder row: someone else's chat, payee or transaction. */
function GhostRow() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 7 }}>
      <Avatar />
      <View style={{ marginLeft: 6 }}>
        <Bar w={58} />
        <Bar w={84} mt={3} color={FILL} />
      </View>
    </View>
  );
}

function ScreenTitle({ children, big = false }: { children: string; big?: boolean }) {
  return (
    <Text style={{ fontSize: big ? 12 : 7.5, fontWeight: 700, marginTop: big ? 2 : 0, textAlign: big ? "left" : "center" }}>
      {children}
    </Text>
  );
}

function Field({ label, value, tap = false }: { label: string; value: string; tap?: boolean }) {
  const inner = (
    <View style={{ paddingHorizontal: 6, paddingVertical: 5 }}>
      <Text style={{ fontSize: 4.8, color: MUTED }}>{label}</Text>
      <Text style={{ fontSize: 6.2, fontWeight: 600, marginTop: 1.5 }}>{value}</Text>
    </View>
  );
  return tap ? (
    <Tap style={{ marginTop: 8 }} tag="TYPE">
      {inner}
    </Tap>
  ) : (
    <View style={{ marginTop: 8, borderWidth: 0.8, borderColor: LINE, borderRadius: 6 }}>{inner}</View>
  );
}

function Button({ label, tap = false, color = DEEP }: { label: string; tap?: boolean; color?: string }) {
  const body = (
    <View style={{ backgroundColor: color, borderRadius: 12, paddingVertical: 5.5, alignItems: "center" }}>
      <Text style={{ fontSize: 6.5, fontWeight: 700, color: "#FFFFFF" }}>{label}</Text>
    </View>
  );
  return tap ? <Tap style={{ borderRadius: 14, padding: 1.5 }}>{body}</Tap> : body;
}

function Amount({ accent = DEEP }: { accent?: string }) {
  return (
    <View style={{ alignItems: "center", marginTop: 14 }}>
      <Text style={{ fontSize: 22, fontWeight: 700, color: accent }}>$</Text>
      <Text style={{ fontSize: 6, color: STONE, marginTop: 2 }}>Enter your order total</Text>
    </View>
  );
}

function Keyboard() {
  const row = (n: number) => (
    <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 2.5 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: 10, height: 12, borderRadius: 2, backgroundColor: "#FFFFFF", marginHorizontal: 1 }} />
      ))}
    </View>
  );
  return (
    <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "#D6D3D1", paddingVertical: 4 }}>
      {row(10)}
      {row(9)}
      {row(7)}
    </View>
  );
}

function ComposeIcon() {
  return (
    <Svg width={11} height={11} viewBox="0 0 24 24">
      <Rect x="3" y="5" width="15" height="15" rx="3" stroke={BLUE} strokeWidth={2} fill="none" />
      <Path d="M10 14 L20 4 L22 6 L12 16 L9 17 Z" fill={BLUE} />
    </Svg>
  );
}

function PlusIcon({ color = STONE }: { color?: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="11" fill={FILL} />
      <Path d="M12 6 V18 M6 12 H18" stroke={color} strokeWidth={2.4} />
    </Svg>
  );
}

function FaceIdIcon() {
  return (
    <Svg width={11} height={11} viewBox="0 0 24 24">
      <Path
        d="M3 8 V5 a2 2 0 0 1 2 -2 H8 M16 3 H19 a2 2 0 0 1 2 2 V8 M21 16 V19 a2 2 0 0 1 -2 2 H16 M8 21 H5 a2 2 0 0 1 -2 -2 V16"
        stroke={GREEN}
        strokeWidth={1.8}
        fill="none"
      />
      <Path d="M9 9 V11 M15 9 V11 M12 9 V13 H11 M9 16 Q12 18 15 16" stroke={GREEN} strokeWidth={1.6} fill="none" />
    </Svg>
  );
}

/* ---- The four screens per method ---------------------------------------- */

/* One drawn screen per step. The words under each come from guideSteps, so
   the picture and the chat text cannot say different things. */
type Frame = { screen: ReactNode };

function applePayFrames(r: GuideRecipient): Frame[] {
  const to = recipientLines(r)[0];
  return [
    {
      screen: (
        <Phone>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 6.5, color: BLUE }}>Edit</Text>
            <Tap style={{ padding: 2 }}>
              <ComposeIcon />
            </Tap>
          </View>
          <ScreenTitle big>Messages</ScreenTitle>
          <View style={{ height: 11, borderRadius: 4, backgroundColor: FILL, marginTop: 5 }} />
          <GhostRow />
          <GhostRow />
          <GhostRow />
          <GhostRow />
          <GhostRow />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ width: 26 }} />
            <ScreenTitle>New Message</ScreenTitle>
            <Text style={{ fontSize: 6, color: BLUE, width: 26, textAlign: "right" }}>Cancel</Text>
          </View>
          <Field label="To:" value={to} tap />
          <Tap style={{ marginTop: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 5 }}>
              <Avatar size={13} color={MUTED} />
              <View style={{ marginLeft: 5, flex: 1 }}>
                <Text style={{ fontSize: 5.2, fontWeight: 600 }}>{to}</Text>
                <Text style={{ fontSize: 4.8, color: BLUE, marginTop: 1 }}>iMessage</Text>
              </View>
            </View>
          </Tap>
          <Keyboard />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <View style={{ alignItems: "center" }}>
            <Avatar size={18} color={MUTED} />
            <Text style={{ fontSize: 5.5, marginTop: 2, color: STONE }}>{to}</Text>
          </View>
          <View style={{ flex: 1 }} />
          <View style={{ borderWidth: 0.8, borderColor: LINE, borderRadius: 8, padding: 4, marginBottom: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 3 }}>
              <Avatar size={8} color="#93C5FD" />
              <Text style={{ fontSize: 6, marginLeft: 5 }}>Camera</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 3 }}>
              <Avatar size={8} color="#FDBA74" />
              <Text style={{ fontSize: 6, marginLeft: 5 }}>Photos</Text>
            </View>
            <Tap>
              <View style={{ flexDirection: "row", alignItems: "center", padding: 3 }}>
                <Avatar size={8} color={DEEP} />
                <Text style={{ fontSize: 6, fontWeight: 700, marginLeft: 5 }}>Apple Cash</Text>
              </View>
            </Tap>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 3 }}>
              <Avatar size={8} color="#C4B5FD" />
              <Text style={{ fontSize: 6, marginLeft: 5 }}>Stickers</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Tap style={{ borderRadius: 8, padding: 1 }}>
              <PlusIcon color={DEEP} />
            </Tap>
            <View style={{ flex: 1, height: 13, borderRadius: 7, borderWidth: 0.8, borderColor: LINE, marginLeft: 5, justifyContent: "center", paddingLeft: 5 }}>
              <Text style={{ fontSize: 5.5, color: MUTED }}>iMessage</Text>
            </View>
          </View>
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <View style={{ alignItems: "center" }}>
            <Avatar size={18} color={MUTED} />
            <Text style={{ fontSize: 5.5, marginTop: 2, color: STONE }}>{to}</Text>
          </View>
          <View style={{ marginTop: 10, borderRadius: 10, backgroundColor: FILL, padding: 8 }}>
            <Text style={{ fontSize: 6, fontWeight: 700, textAlign: "center" }}>Apple Cash</Text>
            <Amount />
            <View style={{ flexDirection: "row", marginTop: 14 }}>
              <View style={{ flex: 1, marginRight: 4 }}>
                <Button label="Request" color={MUTED} />
              </View>
              <View style={{ flex: 1, marginLeft: 4 }}>
                <Button label="Send" tap />
              </View>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 12 }}>
            <FaceIdIcon />
            <Text style={{ fontSize: 6, color: STONE, marginLeft: 4 }}>Confirm with Face ID</Text>
          </View>
        </Phone>
      ),
    },
  ];
}

/** Cash App's home screen: type an amount on the keypad, then Pay. */
function CashKeypad({ amountTap = false, payTap = false }: { amountTap?: boolean; payTap?: boolean }) {
  const amount = (
    <View style={{ alignItems: "center", paddingVertical: 5 }}>
      <Text style={{ fontSize: 22, fontWeight: 700, color: "#FFFFFF" }}>$</Text>
      <Text style={{ fontSize: 6, color: "#FFFFFF", marginTop: 1 }}>Your order total</Text>
    </View>
  );
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "‹"];
  return (
    <View style={{ flex: 1, backgroundColor: GREEN, borderRadius: 12, padding: 8, marginTop: 2 }}>
      <View style={{ marginTop: 4 }}>
        {amountTap ? (
          <Tap tag="TYPE" style={{ borderColor: "#FACC15", backgroundColor: "#22C55E" }}>
            {amount}
          </Tap>
        ) : (
          amount
        )}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
        {keys.map((k) => (
          <View key={k} style={{ width: "33.33%", height: 19, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 9, fontWeight: 600, color: "#FFFFFF" }}>{k}</Text>
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: "row" }}>
        <View style={{ flex: 1, marginRight: 3 }}>
          <Button label="Request" color="#15803D" />
        </View>
        <View style={{ flex: 1, marginLeft: 3 }}>
          {payTap ? <Button label="Pay" tap /> : <Button label="Pay" color="#15803D" />}
        </View>
      </View>
    </View>
  );
}

function cashAppFrames(r: GuideRecipient): Frame[] {
  const to = recipientLines(r)[0];
  return [
    {
      screen: (
        <Phone>
          <CashKeypad amountTap />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <CashKeypad payTap />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle>Pay</ScreenTitle>
          <Field label="To: name, $Cashtag, phone or email" value={to} tap />
          <Tap style={{ marginTop: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 5 }}>
              <Avatar size={13} color="#86EFAC" />
              <View style={{ marginLeft: 5, flex: 1 }}>
                <Text style={{ fontSize: 5.2, fontWeight: 600 }}>{to}</Text>
                <Text style={{ fontSize: 4.8, color: STONE, marginTop: 1 }}>Select</Text>
              </View>
            </View>
          </Tap>
          <Keyboard />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <View style={{ alignItems: "center" }}>
            <Avatar size={18} color="#86EFAC" />
            <Text style={{ fontSize: 5.5, marginTop: 2, color: STONE }}>{to}</Text>
          </View>
          <View style={{ alignItems: "center", marginTop: 12 }}>
            <Text style={{ fontSize: 22, fontWeight: 700, color: GREEN }}>$</Text>
            <Text style={{ fontSize: 6, color: STONE, marginTop: 2 }}>Your order total</Text>
          </View>
          <View style={{ marginTop: 12, flexDirection: "row", alignItems: "center", padding: 5, borderRadius: 6, backgroundColor: FILL }}>
            <Svg width={9} height={9} viewBox="0 0 24 24">
              <Circle cx="12" cy="12" r="11" fill={GREEN} />
              <Path d="M7 12.5 L10.5 16 L17 8.5" stroke="#FFFFFF" strokeWidth={2.4} fill="none" />
            </Svg>
            <Text style={{ fontSize: 5.8, marginLeft: 5, color: STONE }}>Check the name shown</Text>
          </View>
          <View style={{ flex: 1 }} />
          <Button label="Pay" tap color={GREEN} />
        </Phone>
      ),
    },
  ];
}

function chimeFrames(r: GuideRecipient): Frame[] {
  const to = recipientLines(r)[0];
  return [
    {
      screen: (
        <Phone>
          <ScreenTitle big>Home</ScreenTitle>
          <View style={{ marginTop: 6, borderRadius: 8, backgroundColor: FILL, padding: 8 }}>
            <Text style={{ fontSize: 5.5, color: STONE }}>Checking</Text>
            <Text style={{ fontSize: 10, fontWeight: 700, marginTop: 2 }}>$ ••••</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 8 }}>
            <Tap style={{ width: 59, height: 34, justifyContent: "center", alignItems: "center", marginBottom: 6 }}>
              <Text style={{ fontSize: 6.2, fontWeight: 700, color: GREEN }}>Pay Anyone</Text>
            </Tap>
            {["Move Money", "Deposit", "Cards"].map((l) => (
              <View
                key={l}
                style={{ width: 59, height: 34, borderRadius: 6, backgroundColor: FILL, justifyContent: "center", alignItems: "center", marginBottom: 6 }}
              >
                <Text style={{ fontSize: 6, color: STONE }}>{l}</Text>
              </View>
            ))}
          </View>
          <GhostRow />
          <GhostRow />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle big>Pay Anyone</ScreenTitle>
          <View style={{ height: 13, borderRadius: 6, backgroundColor: FILL, marginTop: 6, justifyContent: "center", paddingLeft: 6 }}>
            <Text style={{ fontSize: 5, color: MUTED }}>Name, email or phone</Text>
          </View>
          <Tap style={{ marginTop: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 5 }}>
              <PlusIcon color={GREEN} />
              <Text style={{ fontSize: 6.2, fontWeight: 700, marginLeft: 5 }}>Add a new recipient</Text>
            </View>
          </Tap>
          <Text style={{ fontSize: 5, color: MUTED, marginTop: 9 }}>RECENT</Text>
          <GhostRow />
          <GhostRow />
          <GhostRow />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle>New recipient</ScreenTitle>
          <Field label="Email or phone" value={to} tap />
          <Tap style={{ marginTop: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 5 }}>
              <Avatar size={13} color="#86EFAC" />
              <View style={{ marginLeft: 5, flex: 1 }}>
                <Text style={{ fontSize: 5.2, fontWeight: 600 }}>{to}</Text>
                <Text style={{ fontSize: 4.8, color: STONE, marginTop: 1 }}>Select</Text>
              </View>
            </View>
          </Tap>
          <Keyboard />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle>Pay</ScreenTitle>
          <Amount accent={GREEN} />
          <View style={{ marginTop: 12, borderTopWidth: 0.8, borderTopColor: LINE, paddingTop: 6 }}>
            <Text style={{ fontSize: 5, color: MUTED }}>To</Text>
            <Text style={{ fontSize: 6, fontWeight: 600, marginTop: 1 }}>{to}</Text>
            <Text style={{ fontSize: 5, color: MUTED, marginTop: 6 }}>Review the details</Text>
            <Bar w={90} mt={3} color={FILL} />
          </View>
          <View style={{ flex: 1 }} />
          <Button label="Pay" tap color={GREEN} />
        </Phone>
      ),
    },
  ];
}

function zelleFrames(r: GuideRecipient): Frame[] {
  const to = recipientLines(r)[0];
  const PURPLE = "#6D28D9";
  return [
    {
      screen: (
        <Phone>
          <ScreenTitle big>Payments</ScreenTitle>
          {["Pay bills", "Transfers"].map((l) => (
            <View key={l} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, borderBottomWidth: 0.6, borderBottomColor: LINE }}>
              <Avatar size={9} />
              <Text style={{ fontSize: 6.2, marginLeft: 6 }}>{l}</Text>
            </View>
          ))}
          <Tap style={{ marginTop: 5 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 5 }}>
              <Avatar size={9} color={PURPLE} />
              <Text style={{ fontSize: 6.2, fontWeight: 700, marginLeft: 6 }}>Zelle</Text>
            </View>
          </Tap>
          {["Wire transfer", "Scheduled"].map((l) => (
            <View key={l} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, borderBottomWidth: 0.6, borderBottomColor: LINE }}>
              <Avatar size={9} />
              <Text style={{ fontSize: 6.2, marginLeft: 6 }}>{l}</Text>
            </View>
          ))}
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle big>Zelle</ScreenTitle>
          <View style={{ flexDirection: "row", marginTop: 8 }}>
            <View style={{ flex: 1, marginRight: 3 }}>
              <Button label="Send Money" tap color={PURPLE} />
            </View>
            <View style={{ flex: 1, marginLeft: 3 }}>
              <Button label="Request" color={MUTED} />
            </View>
          </View>
          <Tap style={{ marginTop: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", padding: 5 }}>
              <PlusIcon color={PURPLE} />
              <Text style={{ fontSize: 6.2, fontWeight: 700, marginLeft: 5 }}>Add a new recipient</Text>
            </View>
          </Tap>
          <GhostRow />
          <GhostRow />
          <GhostRow />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle>Add recipient</ScreenTitle>
          <Field label="Email or U.S. mobile number" value={to} tap />
          <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", padding: 5, borderRadius: 6, backgroundColor: FILL }}>
            <Svg width={9} height={9} viewBox="0 0 24 24">
              <Circle cx="12" cy="12" r="11" fill={GREEN} />
              <Path d="M7 12.5 L10.5 16 L17 8.5" stroke="#FFFFFF" strokeWidth={2.4} fill="none" />
            </Svg>
            <Text style={{ fontSize: 5.8, marginLeft: 5, color: STONE }}>Check the name shown</Text>
          </View>
          <View style={{ marginTop: 8 }}>
            <Button label="Continue" tap color={PURPLE} />
          </View>
          <Keyboard />
        </Phone>
      ),
    },
    {
      screen: (
        <Phone>
          <ScreenTitle>Send</ScreenTitle>
          <Amount accent={PURPLE} />
          <View style={{ marginTop: 12, borderTopWidth: 0.8, borderTopColor: LINE, paddingTop: 6 }}>
            <Text style={{ fontSize: 5, color: MUTED }}>To</Text>
            <Text style={{ fontSize: 6, fontWeight: 600, marginTop: 1 }}>{to}</Text>
            <Text style={{ fontSize: 5, color: MUTED, marginTop: 6 }}>Review the details</Text>
            <Bar w={90} mt={3} color={FILL} />
          </View>
          <View style={{ flex: 1 }} />
          <Button label="Send" tap color={PURPLE} />
        </Phone>
      ),
    },
  ];
}

function framesFor(method: GuideMethod, r: GuideRecipient): Frame[] {
  switch (method) {
    case "apple-pay":
      return applePayFrames(r);
    case "cash-app":
      return cashAppFrames(r);
    case "chime":
      return chimeFrames(r);
    case "zelle":
      return zelleFrames(r);
  }
}

function GuideDoc({ method, recipient }: { method: GuideMethod; recipient: GuideRecipient }) {
  const frames = framesFor(method, recipient);
  const steps = guideSteps(method, recipient);
  return (
    <Document title={`How to pay with ${guideName(method)}`} author="Bourbon & Oak">
      {/* Each extra address in the Send to box adds a line: grow the page to match. */}
      <Page
        size={[PAGE_W, PAGE_H + 26 * (recipientLines(recipient).length - 2)]}
        style={s.page}
      >
        <View style={s.brandRow}>
          <Text style={s.brand}>BOURBON &amp; OAK</Text>
          <Text style={s.brandRight}>Payment guide</Text>
        </View>
        <Text style={s.title}>How to pay with {guideName(method)}</Text>

        <View style={s.sendTo}>
          <Text style={s.sendToLabel}>Send to</Text>
          <View>
            {recipientLines(recipient).map((line, i) => (
              <View key={line}>
                {i > 0 && <Text style={s.sendToOr}>or</Text>}
                <Text style={s.sendToValue}>{line}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.grid}>
          {frames.map((f, i) => (
            <View key={i} style={s.cell}>
              {f.screen}
              <View style={s.stepRow}>
                <View style={s.badge}>
                  <Text style={s.badgeText}>{i + 1}</Text>
                </View>
                <Text style={s.caption}>{steps[i]}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ flex: 1 }} />
        <Text style={s.footer}>
          Once it&apos;s done, send us a screenshot in the chat.
        </Text>
      </Page>
    </Document>
  );
}

/** One-page PDF of the guide, ready for uploadInvoiceImage to rasterise. */
export async function renderPaymentGuidePdf(
  method: GuideMethod,
  recipient: GuideRecipient,
): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<GuideDoc method={method} recipient={recipient} />);
}
