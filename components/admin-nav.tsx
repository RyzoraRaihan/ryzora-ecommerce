"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ShoppingBag, Package, Boxes, Tags, Images, Users, BarChart3, TicketPercent, Settings, ChevronRight } from "lucide-react";
const groups = [
 { title:"OVERVIEW", items:[{href:"/admin",label:"Dashboard",icon:LayoutDashboard,exact:true}]},
 { title:"STORE MANAGEMENT", items:[
  {href:"/admin/orders",label:"Orders",icon:ShoppingBag},{href:"/admin/products",label:"Products",icon:Package},
  {href:"/admin/inventory",label:"Inventory",icon:Boxes},{href:"/admin/categories",label:"Categories",icon:Tags},
  {href:"/admin/banners",label:"Hero banners",icon:Images},{href:"/admin/customers",label:"Customers",icon:Users}]},
 { title:"GROWTH & SETTINGS", items:[
  {href:"/admin/reports",label:"Analytics",icon:BarChart3},{href:"/admin/coupons",label:"Coupons",icon:TicketPercent},
  {href:"/admin/settings",label:"Settings",icon:Settings}]}
];
export default function AdminNav(){
 const pathname=usePathname();
 return <nav className="admin-navigation" aria-label="Admin navigation">{groups.map(group=><section className="admin-nav-group" key={group.title}>
  <p className="admin-nav-label">{group.title}</p>{group.items.map(item=>{const active=("exact" in item && item.exact)?pathname===item.href:pathname===item.href||pathname.startsWith(item.href+"/");const Icon=item.icon;
   return <Link key={item.href} href={item.href} className={"admin-nav-link "+(active?"is-active":"")} aria-current={active?"page":undefined}>
    <Icon size={18} strokeWidth={2.1}/><span>{item.label}</span><ChevronRight className="admin-nav-chevron" size={15}/>
   </Link>;
  })}</section>)}</nav>;
}
