import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

const API_URL = "http://localhost:5001/api"; // Android emulator: http://10.0.2.2:5001/api. Set your machine's LAN IP for a physical device.
const C = {
  ink: "#17243A",
  muted: "#7C8799",
  navy: "#172B4D",
  blue: "#3769E8",
  pale: "#F3F6FC",
  line: "#E9EDF4",
  white: "#FFFFFF",
  green: "#1C9B72",
  orange: "#E7933A",
  red: "#D95858",
  lavender: "#EFF0FF",
};
const initialUser = {
  name: "Alex Morgan",
  email: "alex@peopleflow.app",
  role: "employee",
  department: "Product Design",
  position: "Senior Product Designer",
  employeeId: "PF-0248",
  phone: "+1 (555) 013-2458",
  location: "San Francisco, CA",
  joinedAt: "March 2022",
};

async function request(path, options = {}) {
  const token = await AsyncStorage.getItem("token");
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res
    .json()
    .catch(() => ({ message: "Unexpected server response" }));
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}
const Icon = ({ name, color = C.ink, size = 20 }) => (
  <Ionicons name={name} size={size} color={color} />
);
function Button({
  title,
  onPress,
  outline = false,
  small = false,
  disabled = false,
  icon,
}) {
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        outline && styles.buttonOutline,
        small && styles.buttonSmall,
        disabled && { opacity: 0.55 },
      ]}
    >
      {icon && (
        <Icon name={icon} color={outline ? C.blue : C.white} size={17} />
      )}
      <Text
        style={[
          styles.buttonText,
          outline && { color: C.blue },
          small && { fontSize: 12 },
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}
function Heading({ title, action, onAction }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && (
        <TouchableOpacity onPress={onAction}>
          <Text style={styles.link}>{action}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
function Avatar({ name, size = 52 }) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text style={{ color: C.blue, fontWeight: "800", fontSize: size * 0.35 }}>
        {name
          .split(" ")
          .map((x) => x[0])
          .slice(0, 2)
          .join("")}
      </Text>
    </View>
  );
}
function Pill({ text, color = C.green }) {
  return (
    <View style={[styles.pill, { backgroundColor: `${color}17` }]}>
      <Text style={[styles.pillText, { color }]}>{text}</Text>
    </View>
  );
}

export default function App() {
  const [user, setUser] = useState(null),
    [tab, setTab] = useState("Home"),
    [authMode, setAuthMode] = useState("login"),
    [busy, setBusy] = useState(false),
    [form, setForm] = useState({ name: "", email: "", password: "" });
  const [attendance, setAttendance] = useState(null),
    [leaves, setLeaves] = useState([]),
    [team, setTeam] = useState([]),
    [dashboard, setDashboard] = useState(null),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem("user");
      if (saved) {
        setUser(JSON.parse(saved));
      }
    })();
  }, []);
  useEffect(() => {
    if (user) refresh();
  }, [user, tab]);
  async function refresh() {
    setLoading(true);
    try {
      const [d, a, l] = await Promise.all([
        request("/dashboard"),
        request("/attendance/today"),
        request("/leaves"),
      ]);
      setDashboard(d);
      setAttendance(a.attendance);
      setLeaves(l.leaves || []);
      if (user?.role === "admin") {
        const e = await request("/employees");
        setTeam(e.employees || []);
      }
    } catch (e) {
      /* Demo preview remains available if the API is not configured */
    } finally {
      setLoading(false);
    }
  }
  async function authenticate() {
    if (
      !form.email ||
      !form.password ||
      (authMode === "register" && !form.name)
    )
      return Alert.alert("Almost there", "Please complete all fields.");
    setBusy(true);
    try {
      const data = await request(`/auth/${authMode}`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      await AsyncStorage.setItem("token", data.token);
      await AsyncStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
    } catch (e) {
      Alert.alert(
        "Could not sign in",
        e.message + "\n\nConnect the API or try the demo preview.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function actAttendance() {
    try {
      const data =
        attendance?.checkIn && !attendance?.checkOut
          ? await request("/attendance/check-out", { method: "POST" })
          : await request("/attendance/check-in", {
              method: "POST",
              body: JSON.stringify({}),
            });
      setAttendance(data.attendance);
      refresh();
    } catch (e) {
      Alert.alert("Attendance", e.message);
    }
  }
  async function submitLeave() {
    setTab("Leave");
  }
  async function approveLeave(id, status) {
    try {
      await request(`/leaves/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      refresh();
    } catch (e) {
      Alert.alert("Update failed", e.message);
    }
  }
  async function logout() {
    await AsyncStorage.multiRemove(["token", "user"]);
    setUser(null);
    setTab("Home");
  }
  if (!user)
    return (
      <AuthScreen
        form={form}
        setForm={setForm}
        mode={authMode}
        setMode={setAuthMode}
        busy={busy}
        onSubmit={authenticate}
        onDemo={() => {
          setUser(initialUser);
          setTab("Home");
        }}
      />
    );
  const tabs =
    user.role === "admin"
      ? ["Home", "Team", "Leave", "Profile"]
      : ["Home", "Attendance", "Leave", "Profile"];
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.pale} />
      <View style={styles.topbar}>
        <View style={styles.brandMark}>
          <Icon name="people" color="white" size={19} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>peopleflow</Text>
          <Text style={styles.brandSub}>PEOPLE & CULTURE</Text>
        </View>
        <TouchableOpacity style={styles.bell}>
          <Icon name="notifications-outline" color={C.ink} />
          <View style={styles.dot} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTab("Profile")}>
          <Avatar name={user.name} size={40} />
        </TouchableOpacity>
      </View>
      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >
        {tab === "Home" ? (
          <Dashboard
            user={user}
            dashboard={dashboard}
            attendance={attendance}
            leaves={leaves}
            team={team}
            onAttendance={actAttendance}
            onTab={setTab}
            onApprove={approveLeave}
          />
        ) : tab === "Attendance" ? (
          <Attendance
            user={user}
            attendance={attendance}
            onAction={actAttendance}
          />
        ) : tab === "Leave" ? (
          <Leave
            user={user}
            leaves={leaves}
            onApprove={approveLeave}
            onRefresh={refresh}
          />
        ) : tab === "Team" ? (
          <Team team={team} />
        ) : (
          <Profile user={user} setUser={setUser} onLogout={logout} />
        )}
      </ScrollView>
      <View style={styles.nav}>
        {tabs.map((t, i) => {
          const active = tab === t;
          const icons = {
            Home: "grid",
            Attendance: "time",
            Leave: "document-text",
            Profile: "person",
            Team: "people",
          };
          return (
            <TouchableOpacity
              key={t}
              style={styles.navItem}
              onPress={() => setTab(t)}
            >
              <Icon
                name={active ? icons[t] : `${icons[t]}-outline`}
                color={active ? C.blue : C.muted}
                size={21}
              />
              <Text
                style={[
                  styles.navText,
                  active && { color: C.blue, fontWeight: "700" },
                ]}
              >
                {t}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function AuthScreen({ form, setForm, mode, setMode, busy, onSubmit, onDemo }) {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.authPage}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.authLogo}>
            <Icon name="people" size={26} color="white" />
          </View>
          <Text style={styles.authTitle}>
            {mode === "login" ? "Good to see you." : "Let’s get started."}
          </Text>
          <Text style={styles.authSub}>
            {mode === "login"
              ? "Sign in to your PeopleFlow workspace"
              : "Create your employee account"}
          </Text>
          <Card style={{ marginTop: 28 }}>
            {mode === "register" && (
              <Field
                label="FULL NAME"
                placeholder="Your name"
                value={form.name}
                onChangeText={(v) => setForm({ ...form, name: v })}
                icon="person-outline"
              />
            )}
            <Field
              label="WORK EMAIL"
              placeholder="you@company.com"
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
              icon="mail-outline"
              keyboardType="email-address"
            />
            <Field
              label="PASSWORD"
              placeholder="At least 8 characters"
              value={form.password}
              onChangeText={(v) => setForm({ ...form, password: v })}
              icon="lock-closed-outline"
              secureTextEntry
            />
            <Button
              title={
                busy
                  ? "Please wait…"
                  : mode === "login"
                    ? "Sign in"
                    : "Create account"
              }
              onPress={onSubmit}
              disabled={busy}
            />
            <TouchableOpacity
              onPress={() => setMode(mode === "login" ? "register" : "login")}
              style={{ alignItems: "center", marginTop: 18 }}
            >
              <Text style={styles.muted}>
                {mode === "login"
                  ? "New to PeopleFlow? "
                  : "Already have an account? "}
                <Text style={styles.link}>
                  {mode === "login" ? "Create account" : "Sign in"}
                </Text>
              </Text>
            </TouchableOpacity>
          </Card>
          <TouchableOpacity onPress={onDemo} style={styles.demo}>
            <Icon name="sparkles-outline" color={C.blue} size={18} />
            <Text style={styles.demoText}>
              {" "}
              Explore the app with a demo profile
            </Text>
          </TouchableOpacity>
          <Text style={styles.authFoot}>A better day at work starts here.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
function Field({ label, ...props }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          placeholderTextColor="#9AA4B3"
          style={styles.input}
          autoCapitalize={label === "WORK EMAIL" ? "none" : "words"}
          {...props}
        />
      </View>
    </View>
  );
}
function Dashboard({
  user,
  dashboard,
  attendance,
  leaves,
  team,
  onAttendance,
  onTab,
  onApprove,
}) {
  const admin = user.role === "admin";
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const pending = leaves.filter((x) => x.status === "pending");
  return (
    <>
      <View style={styles.greeting}>
        <Text style={styles.date}>{today.toUpperCase()}</Text>
        <Text style={styles.greetTitle}>
          Good morning, {user.name?.split(" ")[0]} <Text>✦</Text>
        </Text>
        <Text style={styles.greetSub}>
          {admin
            ? "Here’s what’s happening across your team."
            : "Here’s your workday at a glance."}
        </Text>
      </View>
      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroEyebrow}>
              {admin ? "TEAM OVERVIEW" : "TODAY’S ATTENDANCE"}
            </Text>
            <Text style={styles.heroTitle}>
              {admin ? "Your people, in sync" : "Make today count"}
            </Text>
          </View>
          <View style={styles.heroIcon}>
            <Icon name={admin ? "people" : "sunny"} color="#F2B85C" size={22} />
          </View>
        </View>
        {admin ? (
          <View style={styles.heroStats}>
            <MiniStat
              value={dashboard?.activeEmployees ?? "24"}
              label="Team members"
            />
            <MiniStat
              value={dashboard?.presentToday ?? "21"}
              label="Present today"
            />
            <MiniStat
              value={dashboard?.pendingLeaves ?? (pending.length || 3)}
              label="Leave requests"
            />
          </View>
        ) : (
          <View style={styles.timeRow}>
            <View>
              <Text style={styles.timeLabel}>CHECK IN</Text>
              <Text style={styles.time}>
                {attendance?.checkIn
                  ? new Date(attendance.checkIn).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "— — : — —"}
              </Text>
            </View>
            <View style={styles.timeDivider} />
            <View>
              <Text style={styles.timeLabel}>CHECK OUT</Text>
              <Text style={styles.time}>
                {attendance?.checkOut
                  ? new Date(attendance.checkOut).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "— — : — —"}
              </Text>
            </View>
            <TouchableOpacity style={styles.clockButton} onPress={onAttendance}>
              <Icon name="arrow-forward" color={C.navy} size={18} />
            </TouchableOpacity>
          </View>
        )}
      </Card>
      <View style={styles.metrics}>
        {(admin
          ? [
              ["people", "24", "Team members", C.blue, "activeEmployees"],
              ["checkmark-circle", "21", "Present today", C.green, "presentToday"],
              ["document-text", "3", "Pending leaves", C.orange, "pendingLeaves"],
            ]
          : [
              ["time", "08:42", "Hours this week", C.blue, "hoursThisWeek"],
              ["calendar", "18", "Days present", C.green, "presentDays"],
              ["airplane", "12", "Leave balance", C.orange, "leaveBalance"],
            ]
        ).map(([ic, val, label, color, key]) => (
          <Card key={label} style={styles.metric}>
            <View
              style={[styles.metricIcon, { backgroundColor: `${color}15` }]}
            >
              <Icon name={ic} color={color} size={17} />
            </View>
            <Text style={styles.metricValue}>
              {dashboard?.[key] ?? val}
            </Text>
            <Text style={styles.metricLabel}>{label}</Text>
          </Card>
        ))}
      </View>
      <Heading title={admin ? "Pending approvals" : "Quick actions"} />
      {admin ? (
        pending.length ? (
          pending
            .slice(0, 2)
            .map((l) => (
              <LeaveRow key={l._id} item={l} admin onApprove={onApprove} />
            ))
        ) : (
          <Card>
            <Text style={styles.muted}>
              No pending requests. You’re all caught up.
            </Text>
          </Card>
        )
      ) : (
        <View style={styles.actions}>
          <QuickAction
            icon="time-outline"
            title="Attendance"
            subtitle="View your hours"
            color={C.blue}
            onPress={() => onTab("Attendance")}
          />
          <QuickAction
            icon="document-text-outline"
            title="Request leave"
            subtitle="Plan time away"
            color="#A072D4"
            onPress={() => onTab("Leave")}
          />
        </View>
      )}
      <Heading
        title={admin ? "Your team" : "Recent activity"}
        action={admin ? "View team" : "View all"}
        onAction={() => onTab(admin ? "Team" : "Attendance")}
      />
      {admin ? (
        <Card>
          <Text style={styles.muted}>
            {team.length
              ? `${team.length} employee profiles in your directory`
              : "Your team directory is ready to view."}
          </Text>
        </Card>
      ) : (
        <Card>
          <ActivityLine
            icon="checkmark-circle"
            title="Attendance marked"
            subtitle="Today · Office"
            color={C.green}
          />
          <View style={styles.separator} />
          <ActivityLine
            icon="airplane"
            title="Leave balance refreshed"
            subtitle="Annual leave · 12 days remaining"
            color={C.blue}
          />
        </Card>
      )}
    </>
  );
}
function MiniStat({ value, label }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}
function QuickAction({ icon, title, subtitle, color, onPress }) {
  return (
    <TouchableOpacity style={styles.quick} onPress={onPress}>
      <View style={[styles.quickIcon, { backgroundColor: `${color}16` }]}>
        <Icon name={icon} color={color} size={21} />
      </View>
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickSub}>{subtitle}</Text>
      <View style={styles.quickArrow}>
        <Icon name="arrow-forward" color={C.muted} size={15} />
      </View>
    </TouchableOpacity>
  );
}
function ActivityLine({ icon, title, subtitle, color }) {
  return (
    <View style={styles.activity}>
      <View style={[styles.activityIcon, { backgroundColor: `${color}15` }]}>
        <Icon name={icon} size={17} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.activityTitle}>{title}</Text>
        <Text style={styles.activitySub}>{subtitle}</Text>
      </View>
      <Icon name="chevron-forward" color="#AAB3C0" size={17} />
    </View>
  );
}
function Attendance({ attendance, onAction }) {
  return (
    <>
      <Text style={styles.pageTitle}>Attendance</Text>
      <Text style={styles.pageSubtitle}>Keep track of your workday.</Text>
      <Card style={styles.attCard}>
        <View style={styles.attIcon}>
          <Icon name="time" color={C.blue} size={25} />
        </View>
        <Text style={styles.attHeadline}>
          Today,{" "}
          {new Date().toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
          })}
        </Text>
        <Text style={styles.attSub}>
          Your attendance is synced with your team.
        </Text>
        <View style={styles.attTimes}>
          <View>
            <Text style={styles.fieldLabel}>CHECK IN</Text>
            <Text style={styles.attTime}>
              {attendance?.checkIn
                ? new Date(attendance.checkIn).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "— — : — —"}
            </Text>
          </View>
          <View>
            <Text style={styles.fieldLabel}>CHECK OUT</Text>
            <Text style={styles.attTime}>
              {attendance?.checkOut
                ? new Date(attendance.checkOut).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "— — : — —"}
            </Text>
          </View>
        </View>
        <Button
          title={
            attendance?.checkIn && !attendance?.checkOut
              ? "Check out"
              : "Check in"
          }
          icon="finger-print-outline"
          onPress={onAction}
        />
      </Card>
      <Heading title="This week" />
      <Card>
        {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map(
          (d, i) => (
            <View key={d} style={[styles.weekRow, i < 4 && styles.weekBorder]}>
              <View style={{ width: 88 }}>
                <Text style={styles.activityTitle}>{d}</Text>
                <Text style={styles.activitySub}>Jun {16 + i}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.progress}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: i === 4 ? "18%" : "100%" },
                    ]}
                  />
                </View>
              </View>
              <Text style={styles.weekHours}>{i === 4 ? "1.5h" : "8.4h"}</Text>
            </View>
          ),
        )}
      </Card>
      <Card style={{ backgroundColor: "#F7F9FD" }}>
        <Text style={styles.activityTitle}>Your week is looking good</Text>
        <Text style={[styles.activitySub, { marginTop: 5 }]}>
          You’re on track with your expected hours.
        </Text>
      </Card>
    </>
  );
}
function Leave({ user, leaves, onApprove, onRefresh }) {
  const [show, setShow] = useState(false),
    [kind, setKind] = useState("Annual leave"),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [reason, setReason] = useState("");
  async function submit() {
    try {
      await request("/leaves", {
        method: "POST",
        body: JSON.stringify({
          type: kind,
          startDate: from,
          endDate: to,
          reason,
        }),
      });
      setShow(false);
      onRefresh();
      Alert.alert("Request sent", "Your leave request has been submitted.");
    } catch (e) {
      Alert.alert(
        "Request not sent",
        e.message + "\nPlease enter dates as YYYY-MM-DD.",
      );
    }
  }
  return (
    <>
      <View style={styles.leaveHeader}>
        <View>
          <Text style={styles.pageTitle}>Time away</Text>
          <Text style={styles.pageSubtitle}>Rest is part of the work.</Text>
        </View>
        {user.role !== "admin" && (
          <Button
            title="New request"
            small
            icon="add"
            onPress={() => setShow(!show)}
          />
        )}
      </View>
      {show && (
        <Card>
          <Text style={styles.sectionTitle}>Request time off</Text>
          <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
          <View style={styles.chips}>
            {["Annual leave", "Sick leave", "Personal"].map((x) => (
              <TouchableOpacity
                key={x}
                onPress={() => setKind(x)}
                style={[styles.chip, kind === x && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, kind === x && { color: C.blue }]}
                >
                  {x}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Field
            label="FROM (YYYY-MM-DD)"
            placeholder="2026-07-06"
            value={from}
            onChangeText={setFrom}
          />
          <Field
            label="TO (YYYY-MM-DD)"
            placeholder="2026-07-08"
            value={to}
            onChangeText={setTo}
          />
          <Field
            label="NOTE TO YOUR MANAGER"
            placeholder="A little context helps…"
            value={reason}
            onChangeText={setReason}
          />
          <Button title="Submit request" onPress={submit} />
        </Card>
      )}
      <Heading
        title={user.role === "admin" ? "Team requests" : "Your requests"}
      />
      {leaves.length ? (
        leaves.map((l) => (
          <LeaveRow
            key={l._id || l.id}
            item={l}
            admin={user.role === "admin"}
            onApprove={onApprove}
          />
        ))
      ) : (
        <Card style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="leaf-outline" color={C.blue} size={23} />
          </View>
          <Text style={styles.activityTitle}>A little room to recharge</Text>
          <Text
            style={[styles.activitySub, { textAlign: "center", marginTop: 6 }]}
          >
            {user.role === "admin"
              ? "No leave requests to review right now."
              : "Your leave requests will appear here when you submit one."}
          </Text>
        </Card>
      )}
    </>
  );
}
function LeaveRow({ item, admin, onApprove }) {
  const status = item.status || "pending";
  const color =
    status === "approved" ? C.green : status === "rejected" ? C.red : C.orange;
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={styles.leaveTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.activityTitle}>
            {admin
              ? item.employee?.name || item.employeeName || "Team member"
              : item.type || "Annual leave"}
          </Text>
          <Text style={styles.activitySub}>
            {item.type || "Annual leave"} ·{" "}
            {item.startDate
              ? new Date(item.startDate).toLocaleDateString()
              : "Dates pending"}{" "}
            – {item.endDate ? new Date(item.endDate).toLocaleDateString() : ""}
          </Text>
        </View>
        <Pill text={status} color={color} />
      </View>
      {item.reason && (
        <Text style={[styles.activitySub, { marginTop: 12 }]}>
          {item.reason}
        </Text>
      )}
      {admin && status === "pending" && (
        <View style={styles.approval}>
          <Button
            title="Approve"
            small
            onPress={() => onApprove(item._id, "approved")}
          />
          <Button
            title="Decline"
            small
            outline
            onPress={() => onApprove(item._id, "rejected")}
          />
        </View>
      )}
    </Card>
  );
}
function Team({ team }) {
  return (
    <>
      <Text style={styles.pageTitle}>Your people</Text>
      <Text style={styles.pageSubtitle}>
        A little closer, wherever you work.
      </Text>
      <Card style={{ marginTop: 20 }}>
        {team.length ? (
          team.map((p, i) => (
            <View
              key={p._id || i}
              style={[styles.teamRow, i < team.length - 1 && styles.weekBorder]}
            >
              <Avatar name={p.name} size={44} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.activityTitle}>{p.name}</Text>
                <Text style={styles.activitySub}>
                  {p.position || p.department || p.email}
                </Text>
              </View>
              <Pill text={p.status || "Active"} color={C.green} />
            </View>
          ))
        ) : (
          <Text style={styles.muted}>
            Your employee directory will appear here when the API is connected.
          </Text>
        )}
      </Card>
    </>
  );
}
function Profile({ user, setUser, onLogout }) {
  const [editing, setEditing] = useState(false),
    [name, setName] = useState(user.name),
    [phone, setPhone] = useState(user.phone || "");
  async function save() {
    try {
      const d = await request("/employees/me", {
        method: "PATCH",
        body: JSON.stringify({ name, phone }),
      });
      const next = d.user || { ...user, name, phone };
      await AsyncStorage.setItem("user", JSON.stringify(next));
      setUser(next);
      setEditing(false);
    } catch (e) {
      Alert.alert("Profile update", e.message);
    }
  }
  return (
    <>
      <Text style={styles.pageTitle}>My profile</Text>
      <Text style={styles.pageSubtitle}>Your PeopleFlow, your details.</Text>
      <Card style={styles.profileCard}>
        <Avatar name={user.name} size={76} />
        <Text style={styles.profileName}>{user.name}</Text>
        <Text style={styles.profileRole}>
          {user.position || "Team member"} · {user.department || "PeopleFlow"}
        </Text>
        <Pill
          text={user.role === "admin" ? "Administrator" : "Active employee"}
          color={C.green}
        />
      </Card>
      <Card>
        <ProfileLine label="EMAIL ADDRESS" value={user.email} />
        <View style={styles.separator} />
        <ProfileLine
          label="EMPLOYEE ID"
          value={user.employeeId || "Assigned by your organization"}
        />
        <View style={styles.separator} />
        <ProfileLine label="DEPARTMENT" value={user.department || "Not set"} />
        {editing ? (
          <>
            <Field label="FULL NAME" value={name} onChangeText={setName} />
            <Field label="PHONE" value={phone} onChangeText={setPhone} />
            <Button title="Save changes" onPress={save} />
          </>
        ) : (
          <Button
            title="Edit profile"
            outline
            icon="create-outline"
            onPress={() => setEditing(true)}
          />
        )}
      </Card>
      <TouchableOpacity onPress={onLogout} style={styles.logout}>
        <Icon name="log-out-outline" color={C.red} />
        <Text style={styles.logoutText}>Sign out</Text>
      </TouchableOpacity>
    </>
  );
}
function ProfileLine({ label, value }) {
  return (
    <View style={{ paddingVertical: 12 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.profileValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.pale },
  topbar: {
    height: 68,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: C.pale,
  },
  brandMark: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: C.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: { fontWeight: "800", fontSize: 17, color: C.ink, letterSpacing: -0.4 },
  brandSub: {
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: C.muted,
    marginTop: 2,
  },
  bell: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
  },
  dot: {
    position: "absolute",
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.red,
    right: 8,
    top: 7,
    borderWidth: 1,
    borderColor: C.white,
  },
  page: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 28 },
  greeting: { marginTop: 13, marginBottom: 20 },
  date: { fontSize: 9, color: C.blue, fontWeight: "800", letterSpacing: 1.4 },
  greetTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: C.ink,
    letterSpacing: -0.8,
    marginTop: 8,
  },
  greetSub: { fontSize: 13, color: C.muted, marginTop: 5 },
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EEF1F6",
  },
  hero: {
    backgroundColor: C.navy,
    borderColor: C.navy,
    padding: 20,
    marginBottom: 12,
  },
  heroTop: { flexDirection: "row", justifyContent: "space-between" },
  heroEyebrow: {
    fontSize: 9,
    color: "#AAB8CF",
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.white,
    marginTop: 7,
    letterSpacing: -0.4,
  },
  heroIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: "#FFFFFF17",
    alignItems: "center",
    justifyContent: "center",
  },
  timeRow: { flexDirection: "row", alignItems: "center", marginTop: 24 },
  timeLabel: {
    fontSize: 8,
    color: "#AAB8CF",
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  time: { fontSize: 17, color: C.white, fontWeight: "700", marginTop: 5 },
  timeDivider: {
    height: 27,
    width: 1,
    backgroundColor: "#FFFFFF24",
    marginHorizontal: 23,
  },
  clockButton: {
    marginLeft: "auto",
    width: 39,
    height: 39,
    borderRadius: 14,
    backgroundColor: "#C4D4FF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroStats: { flexDirection: "row", marginTop: 23 },
  miniValue: { fontSize: 22, color: C.white, fontWeight: "800" },
  miniLabel: { fontSize: 10, color: "#B9C5D7", marginTop: 5 },
  metrics: { flexDirection: "row", gap: 9, marginBottom: 23 },
  metric: { flex: 1, padding: 13, marginBottom: 0, borderRadius: 16 },
  metricIcon: {
    width: 29,
    height: 29,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },
  metricValue: { fontSize: 18, fontWeight: "800", color: C.ink },
  metricLabel: { fontSize: 9, color: C.muted, marginTop: 4 },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    marginTop: 2,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: C.ink },
  link: { fontSize: 12, fontWeight: "700", color: C.blue },
  actions: { flexDirection: "row", gap: 11, marginBottom: 22 },
  quick: {
    flex: 1,
    position: "relative",
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: "#EEF1F6",
  },
  quickIcon: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  quickTitle: { fontSize: 13, fontWeight: "800", color: C.ink },
  quickSub: { fontSize: 10, color: C.muted, marginTop: 4 },
  quickArrow: { position: "absolute", right: 13, top: 15 },
  activity: { flexDirection: "row", alignItems: "center", gap: 11 },
  activityIcon: {
    width: 35,
    height: 35,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  activityTitle: { fontSize: 12, fontWeight: "700", color: C.ink },
  activitySub: { fontSize: 10, color: C.muted, marginTop: 4 },
  separator: { height: 1, backgroundColor: C.line, marginVertical: 14 },
  nav: {
    height: 69,
    backgroundColor: C.white,
    borderTopWidth: 1,
    borderColor: C.line,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingBottom: 4,
  },
  navItem: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minWidth: 55,
  },
  navText: { fontSize: 9, color: C.muted },
  avatar: {
    backgroundColor: "#E7ECFF",
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    height: 47,
    backgroundColor: C.blue,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  buttonOutline: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: "#DDE5F4",
  },
  buttonSmall: {
    height: 35,
    paddingHorizontal: 13,
    borderRadius: 11,
    marginTop: 0,
  },
  buttonText: { fontSize: 14, fontWeight: "700", color: C.white },
  pageTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: C.ink,
    letterSpacing: -0.6,
    marginTop: 15,
  },
  pageSubtitle: {
    fontSize: 13,
    color: C.muted,
    marginTop: 5,
    marginBottom: 20,
  },
  attCard: { alignItems: "center", padding: 23, marginTop: 2 },
  attIcon: {
    width: 54,
    height: 54,
    borderRadius: 19,
    backgroundColor: "#EDF1FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  attHeadline: { fontSize: 17, fontWeight: "800", color: C.ink },
  attSub: { fontSize: 11, color: C.muted, marginTop: 6, textAlign: "center" },
  attTimes: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-around",
    marginVertical: 23,
    paddingVertical: 17,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  attTime: { fontSize: 18, color: C.ink, fontWeight: "700", marginTop: 6 },
  weekRow: { flexDirection: "row", alignItems: "center", paddingVertical: 13 },
  weekBorder: { borderBottomWidth: 1, borderBottomColor: C.line },
  progress: {
    height: 6,
    borderRadius: 5,
    backgroundColor: "#EDF0F5",
    marginRight: 12,
  },
  progressFill: { height: 6, borderRadius: 5, backgroundColor: C.blue },
  weekHours: {
    fontSize: 10,
    fontWeight: "700",
    color: C.ink,
    width: 28,
    textAlign: "right",
    marginLeft: 8,
  },
  leaveHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chips: { flexDirection: "row", gap: 7, marginVertical: 11 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#F4F6FA",
  },
  chipActive: { backgroundColor: "#E9EEFF" },
  chipText: { fontSize: 10, color: C.muted, fontWeight: "600" },
  leaveTop: { flexDirection: "row", alignItems: "center" },
  pill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  pillText: { fontSize: 9, fontWeight: "800", textTransform: "capitalize" },
  approval: { flexDirection: "row", gap: 8, marginTop: 15 },
  teamRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  profileCard: { alignItems: "center", paddingVertical: 23, marginTop: 2 },
  profileName: { fontSize: 20, fontWeight: "800", color: C.ink, marginTop: 12 },
  profileRole: { fontSize: 11, color: C.muted, marginTop: 5, marginBottom: 12 },
  profileValue: { fontSize: 13, fontWeight: "600", color: C.ink, marginTop: 6 },
  logout: {
    height: 50,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  logoutText: { fontSize: 13, color: C.red, fontWeight: "700" },
  fieldLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    color: C.muted,
    marginBottom: 7,
  },
  inputWrap: {
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "#FBFCFE",
    borderRadius: 12,
    minHeight: 45,
    justifyContent: "center",
  },
  input: {
    fontSize: 13,
    color: C.ink,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  authPage: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 25,
    paddingVertical: 30,
  },
  authLogo: {
    width: 55,
    height: 55,
    borderRadius: 18,
    backgroundColor: C.blue,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 25,
  },
  authTitle: {
    fontSize: 29,
    fontWeight: "800",
    color: C.ink,
    letterSpacing: -1,
  },
  authSub: { fontSize: 13, color: C.muted, marginTop: 8 },
  muted: { fontSize: 12, color: C.muted },
  demo: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  demoText: { fontSize: 12, color: C.blue, fontWeight: "700" },
  authFoot: {
    textAlign: "center",
    fontSize: 10,
    color: "#A5AEBC",
    marginTop: 10,
  },
  empty: { alignItems: "center", paddingVertical: 29 },
  emptyIcon: {
    width: 47,
    height: 47,
    borderRadius: 16,
    backgroundColor: "#EFF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
});
