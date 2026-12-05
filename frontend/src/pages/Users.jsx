import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SelectInput from "../components/SelectInput.jsx";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { SkeletonTableRows } from "../components/Skeleton.jsx";

const emptyForm = { name: "", email: "", password: "", role: "cashier" };

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await api.get("/auth/users");
      setUsers(res.data);
    } catch (requestError) {
      setLoadError(requestError.response?.data?.message || "Could not load team members.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api.post("/auth/users", form);
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not create user");
    }
  };

  const toggleActive = async (u) => {
    try {
      await api.patch(`/auth/users/${u._id}`, { active: !u.active });
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Update failed");
    }
  };

  const changeRole = async (u, role) => {
    try {
      await api.patch(`/auth/users/${u._id}`, { role });
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Update failed");
    }
  };

  return (
    <Layout>
      <PageHeader title="Team members" description="Manage store access and team roles." eyebrow="People" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <form onSubmit={submit} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold text-sm">Add User</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <SelectInput
            value={form.role}
            onChange={(role) => setForm({ ...form, role })}
            aria-label="New team member role"
            className="w-full"
            options={[
              { value: "cashier", label: "Cashier" },
              { value: "admin", label: "Admin" },
            ]}
          />
          <button className="w-full bg-brand text-white rounded-lg py-1.5 text-sm">Add User</button>
        </form>

        <div className="min-w-0 xl:col-span-2">
          <div className="table-scroll rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3"></th>
                </tr>
              </thead>
              {loading ? <SkeletonTableRows rows={5} columns={5} /> : <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-t">
                    <td className="p-3">{u.name} {u._id === me._id && <span className="text-xs text-gray-400">(you)</span>}</td>
                    <td className="p-3 text-gray-500">{u.email}</td>
                    <td className="p-3">
                      <SelectInput
                        value={u.role}
                        aria-label={`Role for ${u.name}`}
                        disabled={u._id === me._id}
                        onChange={(role) => changeRole(u, role)}
                        className="w-32"
                        options={[
                          { value: "cashier", label: "Cashier" },
                          { value: "admin", label: "Admin" },
                        ]}
                      />
                    </td>
                    <td className="p-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${u.active ? "bg-green-100 text-green-600" : "bg-gray-100 text-gray-500"}`}>
                        {u.active ? "active" : "disabled"}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleActive(u)}
                        disabled={u._id === me._id}
                        className="text-xs text-red-500 disabled:opacity-30"
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>}
            </table>
            {loadError && <p role="alert" className="p-4 text-sm text-red-700">{loadError}</p>}
          </div>
        </div>
      </div>
    </Layout>
  );
}
