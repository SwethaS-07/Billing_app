import { useMemo, useState } from "react";
import { Avatar, Breadcrumb, Button, Dropdown, Grid, Layout, Menu, Spin } from "antd";
import {
  AppstoreOutlined,
  DashboardOutlined,
  ExportOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PictureOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  ShoppingOutlined,
  TagsOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { WEB_URL } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";

const { Sider, Header, Content } = Layout;

const TITLES: Record<string, string> = {
  "": "Dashboard",
  categories: "Categories",
  products: "Products",
  brands: "Brands",
  faqs: "Questions",
  media: "Media library",
  settings: "Settings",
  users: "Users",
};

export function AdminLayout() {
  const { user, ready, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const [collapsed, setCollapsed] = useState(false);
  // Below the "md" breakpoint the sidebar is a slide-over instead of taking space from the page
  const overlay = !screens.md;

  const crumbs = useMemo(() => {
    const [section, id] = location.pathname.split("/").filter(Boolean);
    const items = [{ title: <Link to="/">Home</Link> }];
    if (section) items.push({ title: id ? <Link to={`/${section}`}>{TITLES[section] ?? section}</Link> : <span>{TITLES[section] ?? section}</span> });
    if (id) items.push({ title: <span>{id === "new" ? "New" : "Edit"}</span> });
    return items;
  }, [location.pathname]);

  if (!ready) return <Spin fullscreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const menu = [
    { key: "/", icon: <DashboardOutlined />, label: "Dashboard" },
    {
      type: "group" as const,
      label: "Catalog",
      children: [
        { key: "/categories", icon: <AppstoreOutlined />, label: "Categories" },
        { key: "/products", icon: <ShoppingOutlined />, label: "Products" },
        { key: "/brands", icon: <TagsOutlined />, label: "Brands" },
      ],
    },
    {
      type: "group" as const,
      label: "Content",
      children: [
        { key: "/faqs", icon: <QuestionCircleOutlined />, label: "Questions" },
        { key: "/media", icon: <PictureOutlined />, label: "Media library" },
      ],
    },
    {
      type: "group" as const,
      label: "Site",
      children: [
        { key: "/settings", icon: <SettingOutlined />, label: "Settings" },
        ...(user.role === "admin" ? [{ key: "/users", icon: <TeamOutlined />, label: "Users" }] : []),
      ],
    },
  ];

  const selected = "/" + (location.pathname.split("/")[1] ?? "");

  return (
    <Layout style={{ minHeight: "100vh", background: "var(--canvas)" }}>
      {overlay && !collapsed && <div className="sider-backdrop" onClick={() => setCollapsed(true)} />}
      <Sider
        className="admin-sider"
        trigger={null}
        collapsible
        collapsed={collapsed}
        breakpoint="lg"
        onBreakpoint={setCollapsed}
        collapsedWidth={overlay ? 0 : 76}
        width={244}
        style={{ position: overlay ? "fixed" : "sticky", top: 0, left: 0, height: "100vh", overflow: "auto", zIndex: 40 }}
      >
        <div className="sider-brand">
          <span className="wordmark">{collapsed ? "S" : "Shankha"}</span>
          {!collapsed && <small>Admin</small>}
        </div>
        <Menu
          mode="inline"
          theme="dark"
          selectedKeys={[selected]}
          items={menu}
          onClick={(e) => {
            navigate(e.key);
            if (overlay) setCollapsed(true);
          }}
        />
        <div className="sider-user">
          <Avatar style={{ background: "var(--brass)", color: "#19110b", fontWeight: 600, flex: "none" }}>{user.name[0]?.toUpperCase()}</Avatar>
          {!collapsed && (
            <div style={{ minWidth: 0 }}>
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name}</div>
              <small>{user.role === "admin" ? "Administrator" : "Editor"}</small>
            </div>
          )}
        </div>
      </Sider>

      <Layout style={{ background: "transparent" }}>
        <Header className="admin-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "0 28px", position: "sticky", top: 0, zIndex: 20, height: 60 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <Button
              type="text"
              className="sider-toggle"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand menu" : "Collapse menu"}
              aria-expanded={!collapsed}
            />
            <Breadcrumb items={crumbs} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Button icon={<ExportOutlined />} href={WEB_URL} target="_blank">
              View website
            </Button>
            <Dropdown
              placement="bottomRight"
              menu={{ items: [{ key: "logout", icon: <LogoutOutlined />, label: "Sign out", onClick: logout }] }}
            >
              <Avatar style={{ background: "var(--ink)", cursor: "pointer" }}>{user.name[0]?.toUpperCase()}</Avatar>
            </Dropdown>
          </div>
        </Header>
        <Content className="page-enter" key={location.pathname} style={{ padding: screens.md ? "28px 32px 56px" : "16px 14px 40px", maxWidth: 1440, width: "100%", margin: "0 auto" }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
