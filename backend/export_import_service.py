"""
Export/Import service for trading journal
Exports trades with images to ZIP archive and imports them back
"""

import os
import csv
import json
import zipfile
import shutil
import traceback
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Optional, Tuple
from . import database


class ExportImportService:
    """Service for exporting/importing trades with images"""
    
    def __init__(self, images_dir: Path, temp_dir: Path):
        self.images_dir = Path(images_dir)
        self.temp_dir = Path(temp_dir)
        self.temp_dir.mkdir(parents=True, exist_ok=True)
    
    def export_trades_to_zip(
        self, 
        filters: Optional[Dict] = None,
        output_path: Optional[str] = None,
        user_config: Optional[Dict] = None
    ) -> Tuple[str, Dict]:
        """
        Export trades with images to ZIP archive
        
        Args:
            filters: Optional filters for trades (date_from, date_to, type, style)
            output_path: Optional custom output path for ZIP file
            user_config: Optional user configuration (nickname, language) to include
            
        Returns:
            Tuple of (zip_file_path, export_stats)
        """
        # Create temporary export directory
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        export_name = f"trades_export_{timestamp}"
        export_dir = self.temp_dir / export_name
        images_export_dir = export_dir / "images"
        
        export_dir.mkdir(parents=True, exist_ok=True)
        images_export_dir.mkdir(parents=True, exist_ok=True)
        
        try:
            # Get trades from database
            trades = database.get_all_trades(filters or {})
            
            if trades.empty:
                raise ValueError("No trades found to export")
            
            stats = {
                'total_trades': len(trades),
                'trades_with_images': 0,
                'total_images': 0,
                'export_timestamp': timestamp
            }
            
            # Export portfolios to JSON
            portfolios = database.get_all_portfolios()
            portfolios_data = []
            for portfolio in portfolios:
                portfolios_data.append({
                    'id': portfolio['id'],
                    'name': portfolio['name'],
                    'initial_capital': portfolio['initial_capital'],
                    'description': portfolio['description'],
                    'is_active': portfolio['is_active']
                })
            
            portfolios_path = export_dir / "portfolios.json"
            with open(portfolios_path, 'w', encoding='utf-8') as f:
                json.dump(portfolios_data, f, indent=2, ensure_ascii=False)
            
            stats['total_portfolios'] = len(portfolios_data)
            
            # Prepare CSV data
            csv_path = export_dir / "trades.csv"
            
            with open(csv_path, 'w', newline='', encoding='utf-8') as csvfile:
                fieldnames = [
                    'id', 'date', 'pair', 'type', 'style', 'direction',
                    'status', 'risk_amount', 'profit_amount', 'rr_ratio',
                    'notes', 'image_filenames', 'portfolio_id',
                    'entry_price', 'exit_price'
                ]
                writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
                writer.writeheader()
                
                for _, trade in trades.iterrows():
                    image_filenames = []
                    
                    # Copy image if exists
                    image_path = trade.get('image_path')
                    if image_path and str(image_path) != 'nan' and str(image_path).strip():
                        # Support multiple images separated by comma
                        image_paths = [p.strip() for p in str(image_path).split(',') if p.strip()]
                        
                        for img_path in image_paths:
                            original_image_path = self.images_dir / img_path
                            
                            if original_image_path.exists():
                                # Create unique filename: trade_{id}_{original_name}
                                original_name = Path(img_path).name
                                new_filename = f"trade_{trade['id']}_{original_name}"
                                dest_path = images_export_dir / new_filename
                                
                                shutil.copy2(original_image_path, dest_path)
                                image_filenames.append(new_filename)
                                stats['total_images'] += 1
                            else:
                                print(f"Warning: Image not found for export: {img_path}")
                        
                        if image_filenames:
                            stats['trades_with_images'] += 1
                    
                    # Write trade to CSV
                    writer.writerow({
                        'id': trade['id'],
                        'date': trade['date'],
                        'pair': trade['pair'],
                        'type': trade.get('type', ''),
                        'style': trade.get('style', ''),
                        'direction': trade.get('direction', ''),
                        'status': trade.get('status', ''),
                        'risk_amount': trade.get('risk_amount', ''),
                        'profit_amount': trade.get('profit_amount', ''),
                        'rr_ratio': trade.get('rr_ratio', ''),
                        'notes': trade.get('notes', ''),
                        'image_filenames': ';'.join(image_filenames),
                        'portfolio_id': trade.get('portfolio_id', ''),
                        'entry_price': trade.get('entry_price', ''),
                        'exit_price': trade.get('exit_price', '')
                    })
            
            # Export user config to JSON
            user_config_path = export_dir / "user_config.json"
            config_data = user_config or {}
            with open(user_config_path, 'w', encoding='utf-8') as f:
                json.dump(config_data, f, indent=2, ensure_ascii=False)
            
            # Create ZIP archive
            if output_path:
                zip_path = Path(output_path)
            else:
                zip_path = self.temp_dir / f"{export_name}.zip"
            
            with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
                # Add user config JSON
                zipf.write(user_config_path, arcname='user_config.json')
                
                # Add portfolios JSON
                zipf.write(portfolios_path, arcname='portfolios.json')
                
                # Add CSV
                zipf.write(csv_path, arcname='trades.csv')
                
                # Add images
                for image_file in images_export_dir.glob('*'):
                    zipf.write(image_file, arcname=f'images/{image_file.name}')
            
            # Cleanup temporary directory
            shutil.rmtree(export_dir)
            
            return str(zip_path), stats
            
        except Exception as e:
            # Cleanup on error
            if export_dir.exists():
                shutil.rmtree(export_dir)
            raise e
    
    def import_trades_from_zip(
        self, 
        zip_path: str,
        overwrite_existing: bool = False
    ) -> Dict:
        """
        Import trades with images from ZIP archive
        
        Args:
            zip_path: Path to ZIP archive
            overwrite_existing: If True, update existing trades; if False, skip duplicates
            
        Returns:
            Import statistics dictionary
        """
        zip_path = Path(zip_path)
        
        if not zip_path.exists():
            raise FileNotFoundError(f"ZIP file not found: {zip_path}")
        
        # Create temporary import directory
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        import_dir = self.temp_dir / f"trades_import_{timestamp}"
        images_import_dir = import_dir / "images"
        
        stats = {
            'total_trades': 0,
            'imported': 0,
            'updated': 0,
            'skipped': 0,
            'errors': [],
            'images_imported': 0,
            'images_missing': 0,
            'portfolios_imported': 0,
            'portfolios_skipped': 0
        }
        
        try:
            # Extract ZIP
            with zipfile.ZipFile(zip_path, 'r') as zipf:
                zipf.extractall(import_dir)
            
            # Debug: check what was extracted
            print(f"Extracted ZIP to: {import_dir}")
            print(f"Images directory: {images_import_dir}")
            print(f"Images directory exists: {images_import_dir.exists()}")
            if images_import_dir.exists():
                images_list = list(images_import_dir.glob('*'))
                print(f"Found {len(images_list)} images in archive")
            
            # Import portfolios first and create ID mapping
            portfolio_id_mapping = {}  # old_id -> new_id
            portfolios_path = import_dir / "portfolios.json"
            
            # Import user config if present
            user_config_path = import_dir / "user_config.json"
            if user_config_path.exists():
                with open(user_config_path, 'r', encoding='utf-8') as f:
                    stats['user_config'] = json.load(f)
            else:
                stats['user_config'] = None
            
            if portfolios_path.exists():
                with open(portfolios_path, 'r', encoding='utf-8') as f:
                    portfolios_data = json.load(f)
                
                for portfolio in portfolios_data:
                    old_id = portfolio['id']
                    name = portfolio['name']
                    
                    # Check if portfolio with this name already exists
                    existing_portfolios = database.get_all_portfolios()
                    existing = next((p for p in existing_portfolios if p['name'] == name), None)
                    
                    if existing:
                        # Use existing portfolio ID
                        portfolio_id_mapping[old_id] = existing['id']
                        stats['portfolios_skipped'] += 1
                    else:
                        # Create new portfolio
                        new_id = database.create_portfolio({
                            'name': name,
                            'initial_capital': portfolio['initial_capital'],
                            'description': portfolio.get('description'),
                            'is_active': portfolio.get('is_active', True)
                        })
                        portfolio_id_mapping[old_id] = new_id
                        stats['portfolios_imported'] += 1
            
            csv_path = import_dir / "trades.csv"
            
            if not csv_path.exists():
                raise FileNotFoundError("trades.csv not found in ZIP archive")
            
            # Read and import trades
            with open(csv_path, 'r', encoding='utf-8') as csvfile:
                reader = csv.DictReader(csvfile)
                
                for row in reader:
                    stats['total_trades'] += 1
                    
                    try:
                        trade_id = int(row['id']) if row.get('id') else None
                        
                        # Prepare trade data
                        trade_data = {
                            'date': row['date'],
                            'pair': row['pair'],
                            'type': row.get('type'),
                            'style': row.get('style'),
                            'direction': row.get('direction'),
                            'status': row.get('status'),
                            'risk_amount': float(row['risk_amount']) if row.get('risk_amount') else None,
                            'profit_amount': float(row['profit_amount']) if row.get('profit_amount') else None,
                            'rr_ratio': float(row['rr_ratio']) if row.get('rr_ratio') else None,
                            'notes': row.get('notes', ''),
                            'entry_price': float(row['entry_price']) if row.get('entry_price') else None,
                            'exit_price': float(row['exit_price']) if row.get('exit_price') else None
                        }
                        
                        # Handle portfolio_id mapping
                        old_portfolio_id = row.get('portfolio_id')
                        if old_portfolio_id and old_portfolio_id.strip() and old_portfolio_id != 'None':
                            try:
                                old_id = int(old_portfolio_id)
                                # Use mapped ID if available, otherwise use original
                                trade_data['portfolio_id'] = portfolio_id_mapping.get(old_id, old_id)
                            except ValueError:
                                trade_data['portfolio_id'] = None
                        else:
                            trade_data['portfolio_id'] = None
                        
                        # Handle images
                        image_filenames_list = []
                        if row.get('image_filenames'):
                            image_filenames = [f.strip() for f in row['image_filenames'].split(';') if f.strip()]
                            
                            for img_name in image_filenames:
                                source_image = images_import_dir / img_name
                                
                                if source_image.exists():
                                    # Generate unique filename
                                    unique_filename = f"{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}_{source_image.name}"
                                    dest_image = self.images_dir / unique_filename
                                    
                                    # Copy image to images directory
                                    shutil.copy2(source_image, dest_image)
                                    image_filenames_list.append(unique_filename)
                                    stats['images_imported'] += 1
                                else:
                                    # Log missing image but continue
                                    stats['images_missing'] += 1
                                    print(f"Warning: Image not found: {img_name} (expected at {source_image})")
                        
                        # Join multiple images with comma (as system supports multiple images)
                        trade_data['image_path'] = ','.join(image_filenames_list) if image_filenames_list else None
                        
                        # Always create new trade - ignore original ID to avoid conflicts
                        # Database will auto-generate new ID
                        try:
                            new_trade_id = database.add_trade(trade_data)
                            stats['imported'] += 1
                            print(f"Imported trade {stats['total_trades']}: new ID = {new_trade_id}")
                        except Exception as import_error:
                            stats['errors'].append({
                                'row': stats['total_trades'],
                                'error': f"Failed to import: {str(import_error)}"
                            })
                            print(f"Error importing trade {stats['total_trades']}: {import_error}")
                            import traceback
                            traceback.print_exc()
                            
                    except Exception as e:
                        stats['errors'].append({
                            'row': stats['total_trades'],
                            'error': str(e)
                        })
            
            # Cleanup temporary directory
            shutil.rmtree(import_dir)
            
            return stats
            
        except Exception as e:
            # Cleanup on error
            if import_dir.exists():
                shutil.rmtree(import_dir)
            raise e
    
    def cleanup_temp_files(self, older_than_hours: int = 24):
        """Remove old temporary files"""
        import time
        
        if not self.temp_dir.exists():
            return
        
        current_time = time.time()
        cutoff_time = current_time - (older_than_hours * 3600)
        
        for item in self.temp_dir.iterdir():
            if item.stat().st_mtime < cutoff_time:
                if item.is_file():
                    item.unlink()
                elif item.is_dir():
                    shutil.rmtree(item)
