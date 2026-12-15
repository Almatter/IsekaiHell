// Tentative offsets from the town center. One grid unit has no established real-world scale.
const offsets={
 'Stonewall Keep':[0,-1.25],"Aldwin's Residence":[-1.5,-.9],'Bloody Delicious':[1.5,.15],"Farmer's Cabin":[-3,1.8],'Forge in Stonewall':[-1.6,.2],'The Keg':[-1,1.1],'The Twice Flipped Coin':[1.35,1.05],Stables:[-1,1.9],'Training Grounds':[0,-2.18],'Surrounding Countryside':[3.2,-1.7],
 'Road to Sootspire':[-2,2],'The Ironbender':[-.9,-.55],'Rockemead Ale':[.9,.5],'Sootspire Mine':[1.75,-1.2],'Tree of Promises':[-1.45,1.25],
 'Road to Yemaya':[2,2],'Small Side-Path':[-.7,1.4],'Central Street':[0,-.7],'Underground Maze':[1,-1.4],'Yemaya Hillside':[-1.8,-1.6],
 'Elven Village of Kirkwall':[-1.7,.8],'Wolf’s Rest Tavern':[1.2,-.9]
}
function drawLocal(c,s,k){
 if(k<12)return
 c.save()
 c.globalAlpha=Math.min(1,(k-12)/12)
 for(const n of caNames){
 const [,x,y]=get(n).p
 c.save();c.translate(x,y)
 if(n==='Stonewall'){
 c.beginPath();c.ellipse(0,0,2.4,2.65,-.2,0,Math.PI*2)
 c.fillStyle='#eacc8dc9';c.fill();c.strokeStyle='#513c34';c.lineWidth=.18;c.stroke();c.strokeStyle='#e3d9bd';c.lineWidth=.09;c.stroke()
 }
 for(const r of records.filter(r=>r.parent===n&&offsets[r.name])){
 const [a,b]=offsets[r.name]
 c.beginPath();c.moveTo(0,0);c.lineTo(a*.6,b*.3);c.lineTo(a,b);c.strokeStyle='#080706';c.lineWidth=Math.max(3.6/s,.09);c.stroke();c.strokeStyle='#ffdd9d';c.lineWidth=Math.max(1.3/s,.038);c.stroke()
 if(/Road|Path|Street|Countryside|Tree|Hillside|Grounds|Maze/.test(r.name))continue
 c.save();c.translate(a,b);c.rotate(a*.35)
 c.fillStyle='#473435';c.fillRect(-.27,-.2,.54,.42);c.fillStyle='#f9dc9e';c.fillRect(-.24,-.18,.48,.35);c.fillStyle='#ae4230';c.fillRect(-.23,-.17,.46,.25);c.fillStyle='#f38852';c.fillRect(-.23,-.17,.46,.105)
 c.restore()
 }
 c.restore()
 }
 c.restore()
}
