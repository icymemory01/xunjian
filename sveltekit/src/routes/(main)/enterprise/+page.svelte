<script>
	import { fmtDate } from '#lib/format.js';
	import XUNJIAN from '#lib/data.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const user = $derived(data.user);
	const overview = $derived(data.overview);
	const enterprise = $derived(overview?.enterprise || user.enterprise);
</script>

<svelte:head><title>企业后台 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">ENTERPRISE</div>
			<h1>{enterprise?.name || '企业后台'}</h1>
			<p>企业负责人共享项目、供应商、货源、报价和锁定记录；所有已生效负责人均可审批加入 / 退出与发送邀请。</p>
		</div>
		{#if user.role === 'enterprise' && enterprise?.status === 'active'}<span class="tag green">企业已生效</span>{/if}
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	{#if !overview}
		<div class="empty">当前账号没有企业身份。请先在个人中心创建企业或申请加入企业。</div>
	{:else if enterprise?.status !== 'active'}
		<div class="notice">企业当前状态：{enterprise?.status}。企业未生效前，工作区功能关闭；请等待平台审核 / 评级。</div>
	{:else if user.membershipStatus !== 'active'}
		<div class="notice">你的企业成员资格当前为：{user.membershipStatus === 'pending' ? '待企业负责人审批' : user.membershipStatus === 'rejected' ? '已被驳回' : user.membershipStatus}。审批通过后才能使用企业工作区。</div>
	{:else}
		<div class="stat-grid">
			<div class="stat-box"><span class="value">{overview.members.length}</span><span class="label">企业负责人</span></div>
			<div class="stat-box"><span class="value">{overview.joinRequests.length}</span><span class="label">待审批加入</span></div>
			<div class="stat-box"><span class="value">{overview.invitations.length}</span><span class="label">待确认邀请</span></div>
			<div class="stat-box"><span class="value">{overview.exitRequests.length}</span><span class="label">待审批退出</span></div>
		</div>

		<div class="card-grid two">
			<div class="form-card">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">企业资料</h2>
				<dl class="kv-list">
					<dt>企业名称</dt><dd>{enterprise.name}</dd>
					<dt>信用代码</dt><dd>{enterprise.credit_code || '—'}</dd>
					<dt>城市</dt><dd>{enterprise.city || '—'}</dd>
					<dt>状态</dt><dd>{enterprise.status}</dd>
					<dt>信用等级</dt><dd>{enterprise.credit_grade || '待评级'}</dd>
					<dt>信用评分</dt><dd>{enterprise.credit_score ?? '—'}</dd>
					<dt>审核备注</dt><dd>{enterprise.review_note || '—'}</dd>
				</dl>
			</div>
			<div class="form-card">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">负责人</h2>
				{#each overview.members as member}
					<div class="material-item" style="margin-bottom:8px">
						<div><strong>{member.name || member.contact}</strong><small>{member.phone || member.account || ''} · {member.enterprise_role === 'primary' ? '第一负责人' : '企业负责人'} · {member.membership_status === 'pending' ? '待审批' : member.membership_status === 'rejected' ? '已驳回' : '已生效'}</small></div>
						{#if member.membership_status === 'pending' && member.enterprise_role !== 'primary'}
							<div class="btn-row"><form method="POST" action="?/approveMember"><input type="hidden" name="id" value={member.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectMember"><input type="hidden" name="id" value={member.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div>
						{:else}
							<span class="tag {member.membership_status === 'pending' ? 'orange' : member.enterprise_role === 'primary' ? 'orange' : 'gray'}">{member.enterprise_role === 'primary' ? '第一负责人' : member.membership_status === 'pending' ? '待审批' : member.membership_status === 'rejected' ? '已驳回' : '负责人'}</span>
						{/if}
					</div>
				{/each}
				{#if user.enterpriseRole === 'primary' && overview.members.length > 1}
					<form method="POST" action="?/transferPrimary" class="form-grid" style="margin-top:12px;grid-template-columns:1fr 1fr;align-items:end">
						<label class="form-field"><span>转交第一负责人</span><select name="userId">{#each overview.members.filter((m) => m.id !== user.id) as member}<option value={member.id}>{member.name || member.contact}</option>{/each}</select></label>
						<button class="btn btn-outline btn-sm" type="submit" style="height:38px">转交</button>
					</form>
				{/if}
			</div>
		</div>

		<div class="section-title"><h2>待处理事项</h2></div>
		<div class="card-grid two">
			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">加入申请</h3>
				{#each overview.joinRequests as request}
					<div class="material-item" style="margin-bottom:8px">
						<div><strong>{request.note || '申请加入企业'}</strong><small>{fmtDate(request.created_at)}</small></div>
						<div class="btn-row"><form method="POST" action="?/approveRequest"><input type="hidden" name="id" value={request.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectRequest"><input type="hidden" name="id" value={request.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div>
					</div>
				{:else}<div class="empty" style="padding:16px">暂无加入申请。</div>{/each}
				<h3 style="margin:16px 0 8px;color:var(--ink)">退出申请</h3>
				{#each overview.exitRequests as request}
					<div class="material-item" style="margin-bottom:8px">
						<div><strong>{request.note || '申请退出企业'}</strong><small>{fmtDate(request.created_at)}</small></div>
						<div class="btn-row"><form method="POST" action="?/approveRequest"><input type="hidden" name="id" value={request.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectRequest"><input type="hidden" name="id" value={request.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div>
					</div>
				{:else}<div class="empty" style="padding:16px">暂无退出申请。</div>{/each}
			</div>
			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">邀请负责人</h3>
				<form method="POST" action="?/invite" class="form-grid" style="grid-template-columns:1fr 1fr;align-items:end">
					<label class="form-field"><span>手机号 / 邮箱</span><input name="identifier" placeholder="对方已注册的个人账号" required /></label>
					<button class="btn btn-primary btn-sm" type="submit" style="height:38px">发送邀请</button>
				</form>
				<h3 style="margin:16px 0 8px;color:var(--ink)">已发送邀请</h3>
				{#each overview.invitations as request}
					<div class="material-item" style="margin-bottom:8px"><div><strong>{request.note || '邀请加入企业'}</strong><small>{fmtDate(request.created_at)}</small></div><span class="tag gray">待确认</span></div>
				{:else}<div class="empty" style="padding:16px">暂无待确认邀请。</div>{/each}
			</div>
		</div>

		<div class="section-title"><h2>供应商与货源挂单</h2><span class="tag">{overview.suppliers?.length || 0} 家</span></div>
		{#if overview.suppliers?.length}
			{#each overview.suppliers as supplier}
				<div class="form-card" style="margin-bottom:14px">
					<h3 style="margin:0 0 8px;color:var(--ink)">{supplier.name} <span class="tag {supplier.verified ? 'green' : 'orange'}">{supplier.verified ? '已核验' : '待核验'}</span></h3>
					<p style="margin:0 0 8px;color:var(--muted);font-size:11px">{supplier.city} · {supplier.address} · 营业执照 {supplier.licenseNo}</p>
					<div class="table-card" style="margin-bottom:12px">
						<table>
							<thead><tr><th>材料</th><th>规格</th><th>类型</th><th>价格</th><th>可供</th><th>交期</th><th>审核</th><th>操作</th></tr></thead>
							<tbody>
								{#each supplier.offers || [] as offer}
									<tr><td>{offer.category}</td><td>{offer.spec}</td><td>{offer.listingType === 'urgent' ? '急售' : '常规'}</td><td>{offer.price}</td><td>{offer.capacity}</td><td>{offer.leadDays} 天</td><td><span class="tag {offer.reviewStatus === 'approved' ? 'green' : offer.reviewStatus === 'rejected' ? 'red' : 'orange'}">{offer.reviewStatus === 'approved' ? '已通过' : offer.reviewStatus === 'rejected' ? '已驳回' : '待审核'}</span></td><td><div class="btn-row"><a href={'/enterprise/offers/' + offer.id + '/edit'}>编辑</a><form method="POST" action="?/deleteOffer"><input type="hidden" name="supplierId" value={supplier.id} /><input type="hidden" name="offerId" value={offer.id} /><button class="btn btn-danger btn-sm" type="submit">删除</button></form></div></td></tr>
								{:else}<tr><td colspan="8">暂无货源。</td></tr>{/each}
							</tbody>
						</table>
					</div>
					{#if supplier.verified}
						<h4 style="margin:12px 0 8px;color:var(--ink)">新增货源</h4>
						<form method="POST" action="?/addOffer" enctype="multipart/form-data" class="form-grid">
							<label class="form-field"><span>材料品类</span><select name="category" required><option value="">请选择</option>{#each Object.keys(XUNJIAN.catalog) as category}<option value={category}>{category}</option>{/each}</select></label>
							<label class="form-field"><span>规格</span><input name="spec" placeholder="例如：HRB400E Φ20" required /></label>
							<label class="form-field"><span>类型</span><select name="listingType"><option value="normal">常规</option><option value="urgent">急售</option></select></label>
							<label class="form-field"><span>质量等级</span><select name="qualityGrade"><option value="A">A</option><option value="B" selected>B</option><option value="C">C</option></select></label>
							<label class="form-field"><span>可供数量</span><input name="capacity" type="number" min="0.01" step="0.01" required /></label>
							<label class="form-field"><span>成本价</span><input name="cost" type="number" min="0" step="0.01" required /></label>
							<label class="form-field"><span>报价</span><input name="price" type="number" min="0.01" step="0.01" required /></label>
							<label class="form-field"><span>交期（天）</span><input name="days" type="number" min="0" value="7" required /></label>
							<label class="form-field span-2"><span>备注</span><input name="note" /></label>
							<label class="form-field span-2"><span>实物图片</span><input name="image" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
							<label class="form-field"><span>急售原因</span><input name="urgentReason" /></label>
							<label class="form-field"><span>批次号</span><input name="batchNo" /></label>
							<label class="form-field"><span>仓库</span><input name="warehouse" /></label>
							<label class="form-field"><span>适用说明</span><input name="usageNote" /></label>
							<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">提交货源审核</button></div>
						</form>
					{:else}
						<div class="notice">供应商仍在平台核验中，通过后可继续新增货源。</div>
					{/if}
				</div>
			{/each}
		{:else}
			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">供应商入驻</h3>
				<p style="margin:0 0 12px;color:var(--muted);font-size:11px;line-height:1.8">提交企业供给能力、资质和首个主营货源。平台核验后进入匹配库与信用档案。</p>
				<form method="POST" action="?/onboardSupplier" enctype="multipart/form-data" class="form-grid">
					<label class="form-field span-2"><span>供应商名称</span><input name="name" required /></label>
					<label class="form-field span-2"><span>经营地址</span><input name="address" required /></label>
					<label class="form-field"><span>城市</span><select name="city" required><option value="">请选择</option>{#each Object.keys(XUNJIAN.cities) as city}<option value={city}>{city}</option>{/each}</select></label>
					<label class="form-field"><span>区县</span><input name="district" /></label>
					<label class="form-field"><span>营业执照号 / 统一社会信用代码</span><input name="licenseNo" required /></label>
					<label class="form-field"><span>可服务区域（逗号分隔）</span><input name="serviceAreas" placeholder="杭州、宁波" required /></label>
					<label class="form-field"><span>资质（逗号分隔）</span><input name="qualifications" placeholder="营业执照、ISO9001" /></label>
					<label class="form-field"><span>主营材料</span><select name="category" required><option value="">请选择</option>{#each Object.keys(XUNJIAN.catalog) as category}<option value={category}>{category}</option>{/each}</select></label>
					<label class="form-field"><span>规格</span><input name="spec" required /></label>
					<label class="form-field"><span>月供能力</span><input name="capacity" type="number" min="0.01" step="0.01" required /></label>
					<label class="form-field"><span>成本价</span><input name="cost" type="number" min="0" step="0.01" required /></label>
					<label class="form-field"><span>报价</span><input name="price" type="number" min="0.01" step="0.01" required /></label>
					<label class="form-field"><span>交期（天）</span><input name="days" type="number" min="0" value="7" required /></label>
					<label class="form-field span-2"><span>备注</span><input name="note" /></label>
					<label class="form-field span-2"><span>实物图片</span><input name="image" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
					<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">提交供应商入驻</button></div>
				</form>
			</div>
		{/if}
	{/if}
</div>
