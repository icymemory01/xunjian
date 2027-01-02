<script>
	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const listing = $derived(data.listing);
	const prefix = $derived(data.jishouPrefix || '');
	const sceneTags = $derived(Array.isArray(listing.scene_tags) ? listing.scene_tags : []);
	const scenes = ['自建房', '临时设施', '临时围挡', '垫层', '非受力构件', '次要构件'];
	const storageOptions = ['3个月内', '3-6个月', '6-12个月', '1年以上'];
	const rustOptions = ['无明显锈', '轻微浮锈', '局部锈蚀', '明显锈蚀'];
</script>

<svelte:head><title>编辑货源 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">EDIT CLEARANCE</div>
			<h1>编辑急售货源</h1>
			<p>{listing.category} · {listing.spec} · 当前状态：{listing.status}</p>
		</div>
		<a class="btn btn-ghost btn-md" href={prefix + '/seller'}>返回卖家中心</a>
	</div>

	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<form method="POST" enctype="multipart/form-data" class="form-card">
		<div class="form-grid">
			<label class="form-field"><span>品类</span><select name="category" required><option value="">请选择品类</option>{#each data.rules as rule}<option value={rule.category} selected={listing.category === rule.category}>{rule.category}</option>{/each}</select></label>
			<label class="form-field"><span>规格</span><input name="spec" value={listing.spec || ''} required /></label>
			<label class="form-field"><span>直径</span><input name="diameter" value={listing.diameter || ''} /></label>
			<label class="form-field"><span>长度</span><input name="length" value={listing.length || ''} /></label>
			<label class="form-field"><span>材质 / 牌号</span><input name="materialGrade" value={listing.material_grade || ''} /></label>
			<label class="form-field"><span>数量（吨）</span><input name="quantity" type="number" min="0.01" step="0.01" value={listing.quantity} required /></label>
			<label class="form-field"><span>急售单价（元/吨）</span><input name="price" type="number" min="0.01" step="0.01" value={listing.price} required /></label>
			<label class="form-field"><span>城市</span><input name="city" value={listing.city || ''} required /></label>
			<label class="form-field span-2"><span>仓库 / 位置</span><input name="location" value={listing.location || ''} required /></label>
			<label class="form-field"><span>库龄</span><select name="storageDuration"><option value="">待确认</option>{#each storageOptions as option}<option value={option} selected={listing.storage_duration === option}>{option}</option>{/each}</select></label>
			<label class="form-field"><span>锈蚀</span><select name="rustLevel"><option value="">待确认</option>{#each rustOptions as option}<option value={option} selected={listing.rust_level === option}>{option}</option>{/each}</select></label>
			<label class="form-field span-2"><span>适用场景（可多选）</span><div class="tag-row">{#each scenes as scene}<label class="tag gray"><input type="checkbox" name="scene" value={scene} checked={sceneTags.includes(scene)} /> {scene}</label>{/each}</div></label>
			<label class="form-field span-2"><span>货物说明</span><textarea name="description" rows="3" required>{listing.description || ''}</textarea></label>
			<label class="form-field span-2"><span>锈蚀 / 外观描述</span><textarea name="rustDescription" rows="2">{listing.rust_description || ''}</textarea></label>
			<label class="form-field"><span>形状描述</span><input name="shapeDescription" value={listing.shape_description || ''} /></label>
			<label class="form-field"><span>低价原因</span><input name="priceReason" value={listing.price_reason || ''} /></label>
			<label class="form-field"><span>联系电话</span><input name="contactPhone" value={listing.contact_phone || data.user.phone || ''} /></label>
			<label class="form-field"><span>微信</span><input name="contactWechat" value={listing.contact_wechat || ''} /></label>
			<label class="form-field span-2"><span>追加实物图片</span><input name="images" type="file" accept=".jpg,.jpeg,.png,.webp" multiple /></label>
			<div class="form-field span-2"><span>其他条件</span><div class="tag-row"><label class="tag gray"><input type="checkbox" name="hasWarranty" value="1" checked={Boolean(listing.has_warranty)} /> 有质保</label><label class="tag gray"><input type="checkbox" name="canInspect" value="1" checked={Boolean(listing.can_inspect)} /> 可看货</label><label class="tag gray"><input type="checkbox" name="canSmallTrial" value="1" checked={Boolean(listing.can_small_trial)} /> 可小批量试提</label><label class="tag gray"><input type="checkbox" name="hasIdMark" value="1" checked={Boolean(listing.has_id_mark)} /> 有标识</label></div></div>
		</div>
		{#if listing.images?.length}<div class="notice" style="margin-top:12px">已有图片 {listing.images.length} 张，本次上传会追加保留。</div>{/if}
		<div class="notice">修改后按当前行情规则重新判断；被拦截的货源需要到卖家中心提交申诉。</div>
		<div class="form-actions"><a class="btn btn-ghost btn-md" href={prefix + '/seller'}>取消</a><button class="btn btn-primary btn-md" type="submit">保存修改</button></div>
	</form>
</div>
